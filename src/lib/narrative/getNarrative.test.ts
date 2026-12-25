// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createResearchStore } from '@/lib/db/researchStore';
import type { NarrativeCall } from '@/lib/services/claudeService';
import type { NarrativeInput } from './prompt';
import { getNarrative, narrativeUnavailable, readNarrativeConfig, resetNarrativeCache, type NarrativeConfig } from './getNarrative';

let testDb: Db;
beforeAll(async () => {
  testDb = await openTestDb();
}, DB_HOOK_TIMEOUT);
afterAll(async () => {
  await testDb.close();
});
beforeEach(async () => {
  await resetTestDb(testDb);
  resetNarrativeCache();
}, DB_HOOK_TIMEOUT);

const NOW = new Date('2026-12-26T03:00:00Z');
const config: NarrativeConfig = { enabled: true, model: 'claude-haiku-5-5', dailyMaxCalls: 3, dailyBudgetUsd: 0.5, cacheHours: 12 };
const input = (over: Partial<NarrativeInput> = {}): NarrativeInput => ({
  overview: { ticker: '7203.T' } as NarrativeInput['overview'],
  financials: {} as NarrativeInput['financials'],
  verdict: { recommendation: 'BUY', scores: { overall: 7.4 } } as NarrativeInput['verdict'],
  news: [],
  macroData: {} as NarrativeInput['macroData'],
  decisionPrice: { price: 2850, date: '2026-12-25', live: false },
  locale: 'en',
  ...over,
});
const usage = { inputTokens: 1_000, outputTokens: 200, webSearches: 0 };
const ok = (text = 'The model rates it BUY.'): NarrativeCall => ({ ok: true, text, usage, model: 'claude-haiku-5-5' });

function counting(result: () => NarrativeCall) {
  const calls: NarrativeInput[] = [];
  return { calls, generate: async (i: NarrativeInput) => { calls.push(i); return result(); } };
}

describe('getNarrative', () => {
  it('writes a summary once and reuses it for the same stock, language, close and verdict', async () => {
    const g = counting(() => ok());
    const store = createResearchStore(testDb, () => NOW);
    const deps = { config, store, generate: g.generate, now: () => NOW };
    expect(await getNarrative(input(), deps)).toEqual({ text: 'The model rates it BUY.', status: 'fresh' });
    expect(await getNarrative(input(), deps)).toEqual({ text: 'The model rates it BUY.', status: 'cached' });
    expect(g.calls).toHaveLength(1);
    expect(await store.callsSince('2026-12-26T00:00:00Z', 'narrative')).toBe(1);
    expect(await store.callsSince('2026-12-26T00:00:00Z', 'research')).toBe(0);
  });

  it('writes a new one for another language, close or verdict', async () => {
    const g = counting(() => ok());
    const deps = { config: { ...config, dailyMaxCalls: 10 }, store: null, generate: g.generate, now: () => NOW };
    await getNarrative(input(), deps);
    await getNarrative(input({ locale: 'ja' }), deps);
    await getNarrative(input({ decisionPrice: { price: 2900, date: '2026-12-26', live: false } }), deps);
    await getNarrative(input({ verdict: { recommendation: 'WAIT', scores: { overall: 6.1 } } as NarrativeInput['verdict'] }), deps);
    expect(g.calls).toHaveLength(4);
  });

  it('asks again once the cache has expired', async () => {
    const g = counting(() => ok());
    let now = NOW;
    const deps = { config, store: null, generate: g.generate, now: () => now };
    await getNarrative(input(), deps);
    now = new Date(NOW.getTime() + 13 * 3_600_000);
    expect((await getNarrative(input(), deps)).status).toBe('fresh');
    expect(g.calls).toHaveLength(2);
  });

  it('pays once when two page loads ask at the same time', async () => {
    const g = counting(() => ok());
    const deps = { config, store: null, generate: g.generate, now: () => NOW };
    const [a, b] = await Promise.all([getNarrative(input(), deps), getNarrative(input(), deps)]);
    expect(g.calls).toHaveLength(1);
    expect(a.text).toBe(b.text);
  });

  it('stops at the daily number of calls (database count)', async () => {
    const g = counting(() => ok());
    const store = createResearchStore(testDb, () => NOW);
    const deps = { config, store, generate: g.generate, now: () => NOW };
    for (const ticker of ['A', 'B', 'C']) {
      expect((await getNarrative(input({ overview: { ticker } as NarrativeInput['overview'] }), deps)).status).toBe('fresh');
    }
    const over = await getNarrative(input({ overview: { ticker: 'D' } as NarrativeInput['overview'] }), deps);
    expect(over).toEqual({ text: null, status: 'budget' });
    expect(narrativeUnavailable(over)).toBe(true);
    expect(g.calls).toHaveLength(3);
  });

  it('stops at the daily spend, counted without a database too', async () => {
    const g = counting(() => ok());
    const deps = { config: { ...config, dailyBudgetUsd: 0.00001 }, store: null, generate: g.generate, now: () => NOW };
    expect((await getNarrative(input(), deps)).status).toBe('fresh');
    expect((await getNarrative(input({ locale: 'pt' }), deps)).status).toBe('budget');
  });

  it('withholds a summary the model declined or wrote as advice, without asking again', async () => {
    const g = counting(() => ({ ok: false, reason: 'advice', usage, model: 'claude-haiku-5-5' }));
    const deps = { config, store: null, generate: g.generate, now: () => NOW };
    const first = await getNarrative(input(), deps);
    expect(first).toEqual({ text: null, status: 'withheld' });
    expect(narrativeUnavailable(first)).toBe(true);
    expect((await getNarrative(input(), deps)).status).toBe('withheld');
    expect(g.calls).toHaveLength(1);
  });

  it('tries again after an error, and counts the failed call at its most', async () => {
    const g = counting(() => ({ ok: false, reason: 'error', usage: null, model: 'claude-haiku-5-5' }));
    const store = createResearchStore(testDb, () => NOW);
    const deps = { config, store, generate: g.generate, now: () => NOW };
    expect((await getNarrative(input(), deps)).status).toBe('error');
    expect((await getNarrative(input(), deps)).status).toBe('error');
    expect(g.calls).toHaveLength(2);
    expect(await store.spentUsd('2026-12-26T00:00:00Z', 'narrative')).toBeGreaterThan(0);
  });

  it('does nothing without a key', async () => {
    const g = counting(() => ok());
    const out = await getNarrative(input(), { config: { ...config, enabled: false }, store: null, generate: g.generate });
    expect(out).toEqual({ text: null, status: 'disabled' });
    expect(narrativeUnavailable(out)).toBe(false);
    expect(g.calls).toHaveLength(0);
  });
});

describe('readNarrativeConfig', () => {
  it('is off without a key and reads its limits from the environment', () => {
    expect(readNarrativeConfig({}).enabled).toBe(false);
    expect(readNarrativeConfig({ ANTHROPIC_API_KEY: 'x' })).toEqual({
      enabled: true, model: 'claude-haiku-5-5', dailyMaxCalls: 300, dailyBudgetUsd: 0.5, cacheHours: 12,
    });
    expect(readNarrativeConfig({ ANTHROPIC_API_KEY: 'x', NARRATIVE_ENABLED: 'false' }).enabled).toBe(false);
    expect(readNarrativeConfig({ ANTHROPIC_API_KEY: 'x', NARRATIVE_DAILY_MAX_CALLS: '50' }).dailyMaxCalls).toBe(50);
  });
});
