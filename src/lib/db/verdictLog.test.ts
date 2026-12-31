// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Verdict } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { createVerdictLog, hashParams, type VerdictLogEntry } from './verdictLog';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';

const verdict: Verdict = {
  recommendation: 'WAIT',
  confidence: 58,
  scores: { overall: 6.5, financials: 3.5, valuation: 10, health: 6, technical: 3, macro: 6, news: 5 },
  fairValue: 4215,
  suggestedBuyPrice: 2950,
  reasons: { bullish: ['Upside vs downside is 5.7 : 1'], bearish: ['Negative or zero free cash flow'] },
  lynchCategory: 'stalwart',
  missingData: [],
  rewardToRisk: 5.7,
};

const entry = (over: Partial<VerdictLogEntry> = {}): VerdictLogEntry => ({
  stock: { ticker: '6762.T', name: 'TDK', sector: 'Technology', industry: 'Electronic Components', currency: 'JPY', financialCurrency: 'JPY' },
  source: 'full',
  price: 2274,
  dataAsOf: '2026-11-19',
  verdict,
  fairValue: { bear: 3168, bull: 5935, method: 'dcf-fcf', note: null },
  regime: 'neutral',
  regimeMosBonus: 0.05,
  params: DEFAULT_ENGINE_PARAMS,
  inputs: { financials: { eps: 182 } },
  ...over,
});

// Clock that moves one minute per call, so "latest" is well defined
const clock = () => {
  let t = Date.parse('2026-11-19T00:00:00Z');
  return () => new Date((t += 60_000));
};

describe('verdict log (Postgres)', () => {
  let db: Db;
  beforeAll(async () => {
    db = await openTestDb();
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
  }, DB_HOOK_TIMEOUT);

  it('saves a verdict and reads it back', async () => {
    const log = createVerdictLog(db, clock());
    const id = await log.save(entry());
    const v = (await log.latest('6762.T'))!;
    expect(v.id).toBe(id);
    expect(v).toMatchObject({ recommendation: 'WAIT', scoreOverall: 6.5, fairValue: 4215, fairValueBear: 3168, rewardToRisk: 5.7, source: 'full' });
  });

  it('saves the split model scores and caps, null while the model is off', async () => {
    const log = createVerdictLog(db, clock());
    await log.save(entry());
    expect(await log.latest('6762.T')).toMatchObject({ scoreQuality: null, scoreExpectations: null, caps: null });
    const caps = [{ gate: '5' as const, to: 'WAIT' as const, reason: 'Expectations 9.0 of 10: the price already assumes good news' }];
    await log.save(entry({ verdict: { ...verdict, split: { quality: 4.8, value: 10, expectations: 9, overall: 6.1 }, caps } }));
    expect(await log.latest('6762.T')).toMatchObject({ scoreQuality: 4.8, scoreExpectations: 9, caps });
  });

  it('returns the most recent verdict and filters by source', async () => {
    const log = createVerdictLog(db, clock());
    await log.save(entry());
    await log.save(entry({ source: 'screener', price: 2300 }));
    expect((await log.latest('6762.T'))!.source).toBe('screener');
    expect((await log.latest('6762.T', 'full'))!.price).toBe(2274);
    expect(await log.list({ source: 'screener' })).toHaveLength(1);
    expect(await log.list()).toHaveLength(2);
    expect(await log.list({ ticker: '6762.T', since: '2026-11-19T00:01:30Z', limit: 5 })).toHaveLength(1);
  });

  it('shares one engine version while the params are the same', async () => {
    const log = createVerdictLog(db, clock());
    await log.save(entry());
    await log.save(entry());
    await log.save(entry({ params: { ...DEFAULT_ENGINE_PARAMS, verdict: { ...DEFAULT_ENGINE_PARAMS.verdict, buyMin: 7.5 } } }));
    const [c, b, a] = await log.list();
    expect(a!.engineVersionId).toBe(b!.engineVersionId);
    expect(c!.engineVersionId).not.toBe(a!.engineVersionId);
  });

  it('starts a new engine version when a rule changes in code (rulesVersion), and saves the code each first ran on', async () => {
    const log = createVerdictLog(db, clock());
    await log.save(entry({ appVersion: '5805bce01234' }));
    await log.save(entry({ appVersion: 'later' }));
    await log.save(entry({ params: { ...DEFAULT_ENGINE_PARAMS, rulesVersion: '2027-01-15' }, appVersion: 'abcdef012345+changes' }));
    const [c, b, a] = await log.list();
    expect(b!.engineVersionId).toBe(a!.engineVersionId);
    expect(c!.engineVersionId).not.toBe(a!.engineVersionId);
    const versions = await db.query<{ app_version: string | null }>('SELECT app_version FROM engine_versions ORDER BY id');
    expect(versions.map((v) => v.app_version)).toEqual(['5805bce01234', 'abcdef012345+changes']);
  });

  it('keeps full precision for prices and values (DOUBLE PRECISION, not 4-byte REAL)', async () => {
    const log = createVerdictLog(db, clock());
    await log.save(entry({ price: 2274.123456789 }));
    expect((await log.latest('6762.T'))!.price).toBe(2274.123456789);
  });

  it('is append-only: verdicts cannot be changed or deleted', async () => {
    await createVerdictLog(db, clock()).save(entry());
    await expect(db.exec("UPDATE verdicts SET recommendation = 'BUY'")).rejects.toThrow(/append-only/);
    await expect(db.exec('DELETE FROM verdicts')).rejects.toThrow(/append-only/);
  });

  it('rolls back the whole save when a part fails', async () => {
    const log = createVerdictLog(db, clock());
    const bad = entry({ verdict: { ...verdict, recommendation: 'SELL' as never } });
    await expect(log.save(bad)).rejects.toThrow();
    expect(await db.query('SELECT * FROM stocks')).toHaveLength(0);
    expect(await db.query('SELECT * FROM engine_versions')).toHaveLength(0);
  });

  it('hashes params deterministically', () => {
    expect(hashParams(DEFAULT_ENGINE_PARAMS)).toBe(hashParams({ ...DEFAULT_ENGINE_PARAMS }));
  });
});
