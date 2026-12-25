// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createPortfolioStore } from '@/lib/db/portfolioStore';
import type { StoredVerdict, VerdictLog } from '@/lib/db/verdictLog';
import { buildPortfolioView } from './portfolioView';
import { cashRequest, newPositionRequest, rulesRequest, saleRequest, markReadRequest } from './requests';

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

const log: VerdictLog = {
  save: async () => 0,
  latest: async (t) =>
    t === '7203.T' ? ({ id: 1, recommendation: 'BUY', fairValue: 4000, createdAt: '2026-12-09T00:00:00Z' } as unknown as StoredVerdict) : null,
  list: async () => [],
};

describe('buildPortfolioView', () => {
  it('adds live price, gain, levels and the latest verdict', async () => {
    const s = createPortfolioStore(testDb);
    await s.addPosition({ ticker: '7203', account: 'nisa', buyPrice: 3000, shares: 200, boughtOn: '2026-12-01' });
    await s.addPosition({ ticker: 'AAPL', account: 'taxable', buyPrice: 200, shares: 10, boughtOn: '2026-12-01' });
    const v = await buildPortfolioView(s, log, { '7203.T': { price: 3300, currency: 'JPY' } });
    const [toyota, apple] = v.positions;
    expect(toyota).toMatchObject({ price: 3300, currency: 'JPY', gainAmount: 60000, peakPrice: 3300, verdict: { recommendation: 'BUY', fairValue: 4000 } });
    expect(toyota!.gainPct).toBeCloseTo(0.1);
    expect(toyota!.levels).toMatchObject({ stopLoss: 2400, takeProfit1: 4000, trailingStop: null });
    expect(apple).toMatchObject({ price: null, currency: 'USD', gainPct: null, verdict: null, levels: { takeProfit1: null } });
    expect(v.rules.stopLossPct).toBe(0.2);
  });
});

describe('portfolio request checks', () => {
  it('accepts good input and refuses bad', async () => {
    expect(newPositionRequest.safeParse({ ticker: '7203', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-09' }).success).toBe(true);
    expect(newPositionRequest.safeParse({ ticker: '7203', account: 'ideco', buyPrice: 3000, shares: 100, boughtOn: '2026-12-09' }).success).toBe(false);
    expect(newPositionRequest.safeParse({ ticker: '7203', account: 'nisa', buyPrice: 3000, shares: 1.5, boughtOn: '2026-12-09' }).success).toBe(false);
    expect(newPositionRequest.safeParse({ ticker: '<x>', account: 'nisa', buyPrice: 3000, shares: 1, boughtOn: '2026-12-09' }).success).toBe(false);
    expect(saleRequest.safeParse({ positionId: 1, soldOn: '9/12/2026', shares: 1, price: 1 }).success).toBe(false);
    expect(rulesRequest.safeParse({ stopLossPct: 0.15, trailingStopPct: 0.1, takeProfit: { firstShare: 0.25, secondStepAbove: 0.1, secondShareOfRest: 0.5 }, riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 }).success).toBe(true);
    expect(rulesRequest.safeParse({ stopLossPct: 15, trailingStopPct: 0.1, takeProfit: { firstShare: 0.25, secondStepAbove: 0.1, secondShareOfRest: 0.5 }, riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 }).success).toBe(false);
    expect(cashRequest.safeParse({ cashJpy: -1 }).success).toBe(false);
    expect(markReadRequest.safeParse({ all: true }).success).toBe(true);
    expect(markReadRequest.safeParse({ all: false }).success).toBe(false);
  });
});
