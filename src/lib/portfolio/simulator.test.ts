import { describe, it, expect } from 'vitest';
import { simulate, SIM_TAX } from './simulator';

const base = { shares: 100, buyPrice: 4690, sellPrice: 5000, dividendPerShare: 0, feePerTrade: 0, account: 'taxable' as const, currency: 'JPY' as const };

describe('simulate', () => {
  it('taxable account: 20.315% on the gain', () => {
    const r = simulate(base)!;
    expect(r.gainJpy).toBe(31_000);
    expect(r.taxJpy).toBeCloseTo(31_000 * 0.20315, 6);
    expect(r.netJpy).toBeCloseTo(31_000 * (1 - 0.20315), 6);
    expect(r.netPct).toBeCloseTo(r.netJpy / 469_000, 9);
  });

  it('NISA: no Japanese tax', () => {
    const r = simulate({ ...base, account: 'nisa', dividendPerShare: 50 })!;
    expect(r.taxJpy).toBe(0);
    expect(r.netJpy).toBe(31_000 + 5_000);
  });

  it('a loss pays no tax; dividends are still taxed', () => {
    const r = simulate({ ...base, sellPrice: 4000, dividendPerShare: 100 })!;
    expect(r.gainJpy).toBe(-69_000);
    expect(r.taxJpy).toBeCloseTo(10_000 * 0.20315, 6);
  });

  it('fees count in the gain and the break-even price', () => {
    const r = simulate({ ...base, feePerTrade: 500 })!;
    expect(r.gainJpy).toBe(30_000);
    expect(r.breakEvenPrice).toBeCloseTo((469_000 + 1_000) / 100, 9);
  });

  it('US stock: exchange rates, 10% US withholding on dividends, Japanese tax on the rest', () => {
    const r = simulate({ shares: 10, buyPrice: 200, sellPrice: 200, dividendPerShare: 4, feePerTrade: 0, account: 'taxable', currency: 'USD', fxBuy: 150, fxSell: 160 })!;
    expect(r.gainJpy).toBe(10 * 200 * 10); // price flat, the yen fell: +¥20,000
    expect(r.dividendsJpy).toBe(6_400);
    expect(r.usWithholdingJpy).toBeCloseTo(640, 9);
    expect(r.taxJpy).toBeCloseTo(SIM_TAX.taxable * (20_000 + 5_760), 6);
    expect(r.breakEvenPrice).toBeCloseTo(300_000 / 1_600, 9);
    expect(simulate({ ...base, currency: 'USD' })).toBeNull(); // no exchange rate
  });

  it('refuses impossible inputs', () => {
    expect(simulate({ ...base, shares: 0 })).toBeNull();
    expect(simulate({ ...base, buyPrice: -1 })).toBeNull();
  });
});
