// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createPortfolioStore } from '@/lib/db/portfolioStore';
import { lotFor, positionSizeFor } from './positionSize';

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

describe('positionSizeFor', () => {
  it('no portfolio yet: asks for positions or cash', async () => {
    const s = createPortfolioStore(testDb);
    expect(await positionSizeFor(s, {}, { ticker: '8253', price: 4811, currency: 'JPY' })).toEqual({ status: 'no-portfolio' });
  });

  it('¥20M in cash, 1% risk, 20% weekly stop sized as 22.5%: Credit Saison at ¥4,811 → 100 shares (184 rounded down to the lot)', async () => {
    const s = createPortfolioStore(testDb);
    await s.saveCash(20_000_000);
    const r = await positionSizeFor(s, {}, { ticker: '8253', price: 4811, currency: 'JPY' });
    expect(r).toMatchObject({ status: 'ok', shares: 100, lot: 100, limitedBy: 'risk', cost: 481_100, totalJpy: 20_000_000, heldShares: 0, stopPct: 0.2 });
    if (r.status === 'ok') {
      expect(r.sizingStopPct).toBeCloseTo(0.225, 9);
      expect(r.lossToStopJpy).toBeCloseTo(108_247.5);
      expect(r.lossPct).toBeCloseTo(0.0054, 4);
    }
  });

  it('counts the positions at live prices and reports shares already held', async () => {
    const s = createPortfolioStore(testDb);
    await s.addPosition({ ticker: '8253.T', account: 'nisa', buyPrice: 4000, shares: 100, boughtOn: '2026-12-01' });
    await s.saveCash(9_519_000);
    const r = await positionSizeFor(s, { '8253.T': { price: 4810, currency: 'JPY' } }, { ticker: '8253.T', price: 4810, currency: 'JPY' });
    expect(r).toMatchObject({ status: 'ok', totalJpy: 10_000_000, heldShares: 100 });
  });

  it('US stock: single shares at the live USD/JPY; no rate → no size', async () => {
    const s = createPortfolioStore(testDb);
    await s.saveCash(10_000_000);
    expect(await positionSizeFor(s, { 'JPY=X': { price: 150, currency: 'JPY' } }, { ticker: 'AAPL', price: 200, currency: 'USD' })).toMatchObject({
      status: 'ok', shares: 14, lot: 1, cost: 2800, // ¥100,000 ÷ (¥30,000 × 22.5%) = 14.8
    });
    expect(await positionSizeFor(s, {}, { ticker: 'AAPL', price: 200, currency: 'USD' })).toEqual({ status: 'no-rate' });
  });

  it('falling price: the size comes split into steps', async () => {
    const s = createPortfolioStore(testDb);
    await s.saveCash(50_000_000);
    const r = await positionSizeFor(s, {}, { ticker: '8253.T', price: 4811, currency: 'JPY', falling: true });
    // 1% of ¥50M ÷ (¥4,811 × 22.5%) = 461 → 400 shares → steps 200 / 100 / 100
    expect(r).toMatchObject({ status: 'ok', shares: 400, steps: [200, 100, 100] });
    expect(await positionSizeFor(s, {}, { ticker: '8253.T', price: 4811, currency: 'JPY' })).toMatchObject({ steps: null });
  });

  it('lots: 100 in Tokyo, 1 elsewhere', async () => {
    expect(lotFor('7203.T')).toBe(100);
    expect(lotFor('AAPL')).toBe(1);
  });
});
