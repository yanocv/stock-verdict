import { describe, expect, it } from 'vitest';
import { simulate } from '@/lib/portfolio/simulator';
import { barParts, breakdown, isComplete, matchingPreset, num, presetPrice, signedYen } from './utils';
import { SELL_PRESETS } from './constants';

const example = simulate({ shares: 100, buyPrice: 2000, sellPrice: 2500, dividendPerShare: 60, feePerTrade: 0, account: 'taxable', currency: 'JPY' })!;

describe('simulator display helpers', () => {
  it('reads empty fields as missing, not 0', () => {
    expect(num('')).toBeNaN();
    expect(num('12.5')).toBe(12.5);
    expect(isComplete('100', '2000', '')).toBe(false);
    expect(isComplete('100', '2000', '2500')).toBe(true);
  });

  it('finds the chip for a sell price', () => {
    expect(presetPrice(2000, 0.25)).toBe(2500);
    expect(matchingPreset(2000, 2500, SELL_PRESETS)).toBe(0.25);
    expect(matchingPreset(2000, 2501, SELL_PRESETS)).toBeNull();
    expect(matchingPreset(NaN, 2500, SELL_PRESETS)).toBeNull();
  });

  it('splits the result so the parts add up to what you keep (design example)', () => {
    const b = breakdown(example);
    expect(b.priceGain).toBe(50000);
    expect(b.dividends).toBe(6000);
    expect(Math.round(b.tax)).toBe(11376);
    expect(Math.round(b.net)).toBe(44624);
    expect(b.priceGain + b.dividends - b.fees - b.usTax - b.tax).toBeCloseTo(b.net, 6);
  });

  it('keeps price gain before fees when there are fees', () => {
    const r = simulate({ shares: 100, buyPrice: 2000, sellPrice: 2500, dividendPerShare: 0, feePerTrade: 500, account: 'nisa', currency: 'JPY' })!;
    const b = breakdown(r);
    expect(b.priceGain).toBe(50000);
    expect(b.fees).toBe(1000);
    expect(b.priceGain - b.fees).toBeCloseTo(b.net, 6);
  });

  it('builds the bar from the parts, a loss as its own part', () => {
    const parts = barParts(breakdown(example));
    expect(parts.map((p) => p.part)).toEqual(['priceGain', 'dividends', 'tax']);
    expect(parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1, 10);
    const loss = simulate({ shares: 100, buyPrice: 2000, sellPrice: 1600, dividendPerShare: 0, feePerTrade: 0, account: 'taxable', currency: 'JPY' })!;
    expect(barParts(breakdown(loss))).toEqual([{ part: 'priceLoss', share: 1 }]);
  });
});

describe('signedYen', () => {
  const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;
  it('writes the sign before the yen sign', () => {
    expect(signedYen(44624.4, yen)).toBe('+¥44,624');
    expect(signedYen(-11376, yen)).toBe('−¥11,376');
    expect(signedYen(0.2, yen)).toBe('¥0');
  });
});
