import { describe, it, expect } from 'vitest';
import { analystCount, analystRatingKey, dcfGridVsPrice, valueBar, verdictSummary } from './utils';

const base = { price: 3017, fairValue: 1785, trendVsSma50: 'below' as const, trendVsSma200: 'below' as const, financialsScore: 6, healthScore: 6 };

describe('verdictSummary', () => {
  it('reads Mitsubishi Heavy as the design does: 69% above, trend down, quality fine, the price is the problem', () => {
    expect(verdictSummary(base)).toEqual({ gap: 'above', pct: 69, trend: 'down', quality: 'fine', problem: 'price' });
  });

  it('gives below, near and none for the fair value', () => {
    expect(verdictSummary({ ...base, price: 1000 }).gap).toBe('below');
    expect(verdictSummary({ ...base, price: 1000 }).pct).toBe(44);
    expect(verdictSummary({ ...base, price: 1790 }).gap).toBe('near');
    expect(verdictSummary({ ...base, fairValue: null })).toMatchObject({ gap: 'none', pct: 0, problem: 'none' });
  });

  it('reads the trend from both averages', () => {
    expect(verdictSummary({ ...base, trendVsSma50: 'above', trendVsSma200: 'above' }).trend).toBe('up');
    expect(verdictSummary({ ...base, trendVsSma50: 'above', trendVsSma200: 'below' }).trend).toBe('mixed');
    expect(verdictSummary({ ...base, trendVsSma50: null }).trend).toBe('none');
  });

  it('grades quality from the financials and health scores, and names the business when a cheap stock is weak', () => {
    expect(verdictSummary({ ...base, financialsScore: 8, healthScore: 7 }).quality).toBe('strong');
    const weakCheap = verdictSummary({ ...base, price: 1000, financialsScore: 4, healthScore: 5 });
    expect(weakCheap).toMatchObject({ quality: 'weak', problem: 'business' });
    expect(verdictSummary({ ...base, financialsScore: 4, healthScore: 4 }).problem).toBe('none');
  });
});

describe('valueBar', () => {
  it('places every level on a scale from 10% under the lowest to 10% over the highest', () => {
    const bar = valueBar({ price: 3017, fairValue: 1785, buyBelow: 1160, bear: 1485, bull: 2206 })!;
    // 1,044 (10% under 1,160) to 3,318.7 (10% over 3,017)
    expect(bar.buyBelow).toBe(5.1);
    expect(bar.price).toBe(86.7);
    expect(bar.price).toBeGreaterThan(bar.fairValue);
    expect(bar.range!.from).toBeLessThan(bar.fairValue);
    expect(bar.range!.to).toBeGreaterThan(bar.fairValue);
  });

  it('is null without a fair value', () => {
    expect(valueBar({ price: 100, fairValue: null, buyBelow: null, bear: null, bull: null })).toBeNull();
  });
});

describe('analystRatingKey', () => {
  it("turns Yahoo's raw ratings into message keys", () => {
    expect(analystRatingKey('strong_buy')).toBe('anStrongBuy');
    expect(analystRatingKey('underperform')).toBe('anUnderperform');
    expect(analystRatingKey('buy')).toBe('anBuy');
  });

  it('never shows an unknown or missing rating raw', () => {
    expect(analystRatingKey('none')).toBeNull();
    expect(analystRatingKey(null)).toBeNull();
  });
});

describe('analystCount', () => {
  it('counts the ratings, so the title matches the bar', () => {
    expect(analystCount({ strongBuy: 5, buy: 10, hold: 2, sell: 0, strongSell: 0, numberOfAnalysts: 16 })).toBe(17);
  });

  it("falls back to Yahoo's count without ratings", () => {
    expect(analystCount({ strongBuy: 0, buy: 0, hold: 0, sell: 0, strongSell: 0, numberOfAnalysts: 4 })).toBe(4);
  });
});

describe('dcfGridVsPrice', () => {
  it('says whether every cell is under or over the price', () => {
    expect(dcfGridVsPrice([1000, 2000], 3017)).toBe('allBelow');
    expect(dcfGridVsPrice([4000, 5000], 3017)).toBe('allAbove');
    expect(dcfGridVsPrice([1000, 5000], 3017)).toBe('mixed');
    expect(dcfGridVsPrice([], 3017)).toBeNull();
  });
});
