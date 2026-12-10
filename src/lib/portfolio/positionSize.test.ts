// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { openPortfolioStore } from '@/lib/db/portfolioStore';
import { lotFor, positionSizeFor } from './positionSize';

describe('positionSizeFor', () => {
  it('no portfolio yet: asks for positions or cash', () => {
    const s = openPortfolioStore(':memory:');
    expect(positionSizeFor(s, {}, { ticker: '8253', price: 4811, currency: 'JPY' })).toEqual({ status: 'no-portfolio' });
    s.close();
  });

  it('¥10M in cash, 1% risk, 15% stop: Credit Saison at ¥4,811 → 100 shares (138 rounded down to the lot)', () => {
    const s = openPortfolioStore(':memory:');
    s.saveCash(10_000_000);
    const r = positionSizeFor(s, {}, { ticker: '8253', price: 4811, currency: 'JPY' });
    expect(r).toMatchObject({ status: 'ok', shares: 100, lot: 100, limitedBy: 'risk', cost: 481_100, totalJpy: 10_000_000, heldShares: 0 });
    if (r.status === 'ok') {
      expect(r.lossToStopJpy).toBeCloseTo(72_165);
      expect(r.lossPct).toBeCloseTo(0.0072, 4);
    }
    s.close();
  });

  it('counts the positions at live prices and reports shares already held', () => {
    const s = openPortfolioStore(':memory:');
    s.addPosition({ ticker: '8253.T', account: 'nisa', buyPrice: 4000, shares: 100, boughtOn: '2026-12-01' });
    s.saveCash(9_519_000);
    const r = positionSizeFor(s, { '8253.T': { price: 4810, currency: 'JPY' } }, { ticker: '8253.T', price: 4810, currency: 'JPY' });
    expect(r).toMatchObject({ status: 'ok', totalJpy: 10_000_000, heldShares: 100 });
    s.close();
  });

  it('US stock: single shares at the live USD/JPY; no rate → no size', () => {
    const s = openPortfolioStore(':memory:');
    s.saveCash(10_000_000);
    expect(positionSizeFor(s, { 'JPY=X': { price: 150, currency: 'JPY' } }, { ticker: 'AAPL', price: 200, currency: 'USD' })).toMatchObject({
      status: 'ok', shares: 22, lot: 1, cost: 4400,
    });
    expect(positionSizeFor(s, {}, { ticker: 'AAPL', price: 200, currency: 'USD' })).toEqual({ status: 'no-rate' });
    s.close();
  });

  it('falling price: the size comes split into steps', () => {
    const s = openPortfolioStore(':memory:');
    s.saveCash(30_000_000);
    const r = positionSizeFor(s, {}, { ticker: '8253.T', price: 4811, currency: 'JPY', falling: true });
    // 1% of ¥30M ÷ (¥4,811 × 15%) = 415 → 400 shares → steps 200 / 100 / 100
    expect(r).toMatchObject({ status: 'ok', shares: 400, steps: [200, 100, 100] });
    expect(positionSizeFor(s, {}, { ticker: '8253.T', price: 4811, currency: 'JPY' })).toMatchObject({ steps: null });
    s.close();
  });

  it('lots: 100 in Tokyo, 1 elsewhere', () => {
    expect(lotFor('7203.T')).toBe(100);
    expect(lotFor('AAPL')).toBe(1);
  });
});
