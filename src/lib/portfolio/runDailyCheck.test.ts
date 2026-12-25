// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createPortfolioStore } from '@/lib/db/portfolioStore';
import type { StoredVerdict, VerdictLog } from '@/lib/db/verdictLog';
import { autoCheckIfDue, runDailyCheck } from './runDailyCheck';

let testDb: Db;
beforeAll(async () => {
  testDb = await openTestDb();
}, DB_HOOK_TIMEOUT);
afterAll(async () => {
  await testDb.close();
});
beforeEach(async () => {
  await resetTestDb(testDb);
}, DB_HOOK_TIMEOUT);

const stubLog = (verdicts: Record<string, Partial<StoredVerdict>>): VerdictLog => ({
  save: async () => 0,
  latest: async (t) => (verdicts[t] ? ({ id: null, ...verdicts[t] } as unknown as StoredVerdict) : null),
  list: async () => [],
});

describe('runDailyCheck', () => {
  it('checks open positions against the latest verdict and saves alerts', async () => {
    const s = createPortfolioStore(testDb);
    const toyota = await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 400, boughtOn: '2026-12-01', verdict: 'BUY' });
    await s.addPosition({ ticker: '6762.T', account: 'taxable', buyPrice: 2000, shares: 100, boughtOn: '2026-12-01' });
    const log = stubLog({ '7203.T': { recommendation: 'WAIT', fairValue: 3600 } });

    const r = await runDailyCheck(s, log, { '7203.T': 3700 });
    expect(r.checked).toBe(1);
    expect(r.noPrice).toEqual(['6762.T']);
    expect(r.alerts.map((a) => a.type)).toEqual(['take-profit-1', 'verdict-change']);
    expect(r.alerts[0]).toMatchObject({ ticker: '7203.T', level: 3600, shares: 100 });
    expect(await s.position(toyota)).toMatchObject({ peakPrice: 3700, lastVerdict: 'WAIT' });

    // Next day: nothing new fires
    expect((await runDailyCheck(s, log, { '7203.T': 3650 })).alerts).toEqual([]);
    expect(await s.alerts()).toHaveLength(2);
  });

  it('works without a verdict log: stop-loss only', async () => {
    const s = createPortfolioStore(testDb);
    await s.addPosition({ ticker: 'AAPL', account: 'taxable', buyPrice: 200, shares: 10, boughtOn: '2026-12-01' });
    // Wednesday: the weekly stop isn't checked; Friday after the New York close: it is
    expect((await runDailyCheck(s, null, { AAPL: 160 }, { now: new Date('2026-12-09T22:00:00Z') })).alerts).toEqual([]);
    const r = await runDailyCheck(s, null, { AAPL: 160 }, { now: new Date('2026-12-11T22:00:00Z') });
    expect(r.alerts).toEqual([expect.objectContaining({ type: 'stop-loss', level: 160, shares: 10, ticker: 'AAPL' })]);
  });
});

describe('runDailyCheck: the weekly stop on finished weeks', () => {
  it('reads the weeks finished since the buy from the price history; weeks before the buy do not count', async () => {
    const s = createPortfolioStore(testDb);
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    const closes = [
      { date: '2026-11-27', close: 2000 }, // before the buy
      { date: '2026-12-04', close: 2900 },
      { date: '2026-12-11', close: 2350 }, // under the 20% stop at 2400; nobody opened the page that weekend
      { date: '2026-12-14', close: 2500 },
    ];
    const asked: string[] = [];
    const closesFor = async (t: string) => {
      asked.push(t);
      return closes;
    };
    const wednesday = new Date('2026-12-16T07:00:00Z'); // after Wednesday's close in Tokyo
    const r = await runDailyCheck(s, null, { '7203.T': 2600 }, { now: wednesday, closesFor });
    expect(asked).toEqual(['7203.T']);
    expect(r.alerts).toEqual([expect.objectContaining({ type: 'stop-loss', price: 2350, level: 2400, weekOf: '2026-12-11' })]);
    expect((await s.alerts())[0]).toMatchObject({ type: 'stop-loss', price: 2350, weekOf: '2026-12-11' });

    // History that fails to load: the check still runs on today's price
    const s2 = createPortfolioStore(testDb);
    await s2.addPosition({ ticker: '6762.T', account: 'nisa', buyPrice: 2000, shares: 100, boughtOn: '2026-12-01' });
    const failing = async () => { throw new Error('Yahoo down'); };
    expect((await runDailyCheck(s2, null, { '7203.T': 2600, '6762.T': 2100 }, { now: wednesday, closesFor: failing })).checked).toBe(2);
  });
});

describe('autoCheckIfDue', () => {
  const live = { '7203.T': { price: 3000, currency: 'JPY' } };
  const thu16jst = new Date('2026-12-10T07:00:00Z');

  it('runs once after a close, records it as automatic, then waits for the next close', async () => {
    const s = createPortfolioStore(testDb, () => thu16jst);
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    expect((await autoCheckIfDue(s, null, live, thu16jst))?.checked).toBe(1);
    expect(await s.lastCheck()).toMatchObject({ trigger: 'auto', positionsChecked: 1, alerts: 0, noPrice: [] });
    expect(await autoCheckIfDue(s, null, live, new Date('2026-12-10T08:00:00Z'))).toBeNull();
    expect((await autoCheckIfDue(s, null, live, new Date('2026-12-11T07:00:00Z')))?.checked).toBe(1);
  });

  it('skipped and not recorded without positions or without any price', async () => {
    const s = createPortfolioStore(testDb);
    expect(await autoCheckIfDue(s, null, live, thu16jst)).toBeNull();
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    expect(await autoCheckIfDue(s, null, {}, thu16jst)).toBeNull();
    expect(await s.lastCheck()).toBeNull();
  });

  it('two page loads at once run it once (CALCULATIONS §11)', async () => {
    const s = createPortfolioStore(testDb, () => thu16jst);
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01', verdict: 'BUY' });
    const log = stubLog({ '7203.T': { recommendation: 'WAIT', fairValue: 3600 } });
    const runs = await Promise.all([1, 2, 3].map(() => autoCheckIfDue(s, log, live, thu16jst)));
    expect(runs.filter((r) => r !== null)).toHaveLength(1);
    expect(await testDb.query('SELECT trigger, positions_checked FROM daily_checks')).toEqual([{ trigger: 'auto', positions_checked: 1 }]);
    expect(await s.alerts()).toHaveLength(1);
  });

  it('a check that fails gives its claim back, so the next visit runs it', async () => {
    const s = createPortfolioStore(testDb, () => thu16jst);
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    const broken: VerdictLog = { ...stubLog({}), latest: async () => { throw new Error('database gone'); } };
    await expect(autoCheckIfDue(s, broken, live, thu16jst)).rejects.toThrow('database gone');
    expect(await s.lastCheck()).toBeNull();
    expect((await autoCheckIfDue(s, null, live, thu16jst))?.checked).toBe(1);
  });

  it('a manual check counts as the check for that close', async () => {
    const s = createPortfolioStore(testDb, () => thu16jst);
    await s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    await runDailyCheck(s, null, { '7203.T': 3000 });
    expect((await s.lastCheck())?.trigger).toBe('manual');
    expect(await autoCheckIfDue(s, null, live, thu16jst)).toBeNull();
  });
});
