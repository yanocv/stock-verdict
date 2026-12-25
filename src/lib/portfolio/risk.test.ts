import { describe, it, expect } from 'vitest';
import { correlatedPairs, CORRELATION_MAX_PAIRS, portfolioRisk, priceSwings, returnCorrelation, sizeForRisk, splitIntoSteps, SWING_DAYS, toJpy, type DatedClose, type RiskPositionInput } from './risk';

/** Closes on consecutive calendar days from 2026-01-01 */
const dated = (closes: number[], skip: (i: number) => boolean = () => false): DatedClose[] =>
  closes.map((close, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), close })).filter((_, i) => !skip(i));

const rules = { riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 };
const pos = (over: Partial<RiskPositionInput>): RiskPositionInput => ({
  ticker: '7203.T', sector: 'Consumer Cyclical', sharesHeld: 100, price: 3000, currency: 'JPY', stop: 2550, ...over,
});

describe('toJpy', () => {
  it('yen as is, dollars at the rate, other currencies unknown', () => {
    expect(toJpy(100, 'JPY', null)).toBe(100);
    expect(toJpy(100, 'USD', 150)).toBe(15000);
    expect(toJpy(100, 'USD', null)).toBeNull();
    expect(toJpy(100, 'TWD', 150)).toBeNull();
  });
});

describe('portfolioRisk', () => {
  it('totals, weights, loss to the stops, and cash', () => {
    const r = portfolioRisk(
      [pos({}), pos({ ticker: 'AAPL', sector: 'Technology', sharesHeld: 10, price: 200, currency: 'USD', stop: 170 })],
      400_000,
      150,
      rules
    );
    // Toyota 300,000; Apple 10 × 200 × 150 = 300,000; cash 400,000
    expect(r.investedJpy).toBe(600_000);
    expect(r.totalJpy).toBe(1_000_000);
    expect(r.cashWeight).toBeCloseTo(0.4);
    // Losses to stop: Toyota 450 × 100 = 45,000; Apple 30 × 10 × 150 = 45,000
    expect(r.lossIfAllStopsJpy).toBe(90_000);
    expect(r.lossIfAllStopsPct).toBeCloseTo(0.09);
    expect(r.positions[0]).toMatchObject({ weight: 0.3, overStockCap: true, overRiskPerTrade: true });
    expect(r.sectors.map((s) => s.sector)).toEqual(['Consumer Cyclical', 'Technology']);
    expect(r.sectors[0]).toMatchObject({ weight: 0.3, overCap: false });
  });

  it('sector over its cap; unknown sector is never flagged', () => {
    const r = portfolioRisk([pos({ sharesHeld: 200 }), pos({ ticker: '9999.T', sector: null, sharesHeld: 200 })], 0, null, rules);
    expect(r.sectors.find((s) => s.sector === 'Consumer Cyclical')?.overCap).toBe(true);
    expect(r.sectors.find((s) => s.sector === 'Unknown')?.overCap).toBe(false);
  });

  it('no loss counted under the stop; unpriced positions left out', () => {
    const r = portfolioRisk([pos({ price: 2000 }), pos({ ticker: 'AAPL', price: 200, currency: 'USD' })], 0, null, rules);
    expect(r.lossIfAllStopsJpy).toBe(0);
    expect(r.unpriced).toEqual(['AAPL']);
    expect(r.totalJpy).toBe(200_000);
  });

  it('empty portfolio: no shares', () => {
    const r = portfolioRisk([], 0, null, rules);
    expect(r.totalJpy).toBe(0);
    expect(r.cashWeight).toBeNull();
    expect(r.lossIfAllStopsPct).toBeNull();
  });
});

describe('sizeForRisk', () => {
  const base = { stopPct: 0.15, currency: 'JPY', usdJpy: null, totalJpy: 10_000_000, rules, lot: 100 };
  it('fixed risk: 1% of ¥10M = ¥100,000 at a 15% stop on ¥3,000 → 222 shares → 200 (100-share lots)', () => {
    expect(sizeForRisk({ ...base, price: 3000 })).toEqual({ shares: 200, limitedBy: 'risk', costJpy: 600_000, lossToStopJpy: 90_000 });
  });
  it('the stock cap wins when the stop is tight', () => {
    expect(sizeForRisk({ ...base, price: 3000, stopPct: 0.02 })).toMatchObject({ shares: 600, limitedBy: 'stock-cap' });
  });
  it('US stocks in dollars, single shares', () => {
    expect(sizeForRisk({ ...base, price: 200, currency: 'USD', usdJpy: 150, lot: 1 })).toMatchObject({ shares: 22 });
  });
  it('null without a total or an exchange rate', () => {
    expect(sizeForRisk({ ...base, price: 3000, totalJpy: 0 })).toBeNull();
    expect(sizeForRisk({ ...base, price: 200, currency: 'USD' })).toBeNull();
  });
});

describe('splitIntoSteps', () => {
  it('up to three steps of whole lots, larger first', () => {
    expect(splitIntoSteps(300, 100)).toEqual([100, 100, 100]);
    expect(splitIntoSteps(500, 100)).toEqual([200, 200, 100]);
    expect(splitIntoSteps(200, 100)).toEqual([100, 100]);
    expect(splitIntoSteps(100, 100)).toEqual([100]);
    expect(splitIntoSteps(22, 1)).toEqual([8, 7, 7]);
    expect(splitIntoSteps(0, 100)).toEqual([]);
  });
});

describe('priceSwings (price swings over the past year)', () => {
  it('worst drop is the deepest fall from a high to a later low', () => {
    // 100 → 120 (high) → 90 (−25%) → 130 → 117 (−10%), padded to 61 closes
    const closes = [...Array(56).fill(100), 120, 90, 130, 117, 117];
    expect(priceSwings(closes).worstDrop).toBeCloseTo(-0.25, 10);
  });

  it('volatility = stdev of daily log returns × √252', () => {
    // Alternating +1% / −1% log moves: sample stdev ≈ 0.01, so ≈ 15.9% a year
    const closes = Array.from({ length: 101 }, (_, i) => 100 * Math.exp(i % 2 === 0 ? 0 : 0.01));
    const v = priceSwings(closes).volatility!;
    expect(v).toBeGreaterThan(0.158);
    expect(v).toBeLessThan(0.161);
  });

  it('a flat price has no swings, and fewer than 60 returns give nothing', () => {
    expect(priceSwings(Array(100).fill(500))).toEqual({ volatility: 0, worstDrop: 0 });
    expect(priceSwings(Array(60).fill(500))).toEqual({ volatility: null, worstDrop: null });
    expect(priceSwings(null)).toEqual({ volatility: null, worstDrop: null });
  });

  it('uses only the last year of closes', () => {
    // A crash two years ago, then a calm year: no drop counted
    const closes = [100, 40, ...Array(SWING_DAYS + 1).fill(80)];
    expect(priceSwings(closes).worstDrop).toBe(0);
  });

  it('portfolioRisk carries the swings per position', () => {
    const r = portfolioRisk(
      [{ ticker: '7203.T', sector: null, sharesHeld: 100, price: 117, currency: 'JPY', stop: 90, closes: dated([...Array(56).fill(100), 120, 90, 130, 117, 117]) }],
      0, null, { riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 }
    );
    expect(r.positions[0]!.worstDrop).toBeCloseTo(-0.25, 10);
  });
});

describe('returnCorrelation and correlatedPairs (holdings that move together)', () => {
  // A wiggly series and transforms of it
  const base = Array.from({ length: 120 }, (_, i) => 100 * Math.exp(0.02 * Math.sin(i * 1.7) + 0.01 * Math.cos(i * 0.9)));
  const twin = base.map((x) => x * 3);
  const mirror = base.map((x) => 10_000 / x);

  it('is 1 for the same moves, −1 for opposite moves', () => {
    expect(returnCorrelation(dated(base), dated(twin))).toBeCloseTo(1, 10);
    expect(returnCorrelation(dated(base), dated(mirror))).toBeCloseTo(-1, 10);
  });

  it('uses only dates both traded (a market holiday on one side is skipped, not misaligned)', () => {
    const withHoliday = dated(twin, (i) => i === 50);
    expect(returnCorrelation(dated(base), withHoliday)).toBeCloseTo(1, 10);
  });

  it('is null with too little shared history or no movement', () => {
    expect(returnCorrelation(dated(base.slice(0, 40)), dated(twin.slice(0, 40)))).toBeNull();
    expect(returnCorrelation(dated(Array(100).fill(5)), dated(twin.slice(0, 100)))).toBeNull();
    expect(returnCorrelation(null, dated(twin))).toBeNull();
  });

  it('lists pairs at 0.7 or more, highest first, each pair once', () => {
    const pairs = correlatedPairs([
      { ticker: 'A', closes: dated(base) },
      { ticker: 'B', closes: dated(twin) },
      { ticker: 'C', closes: dated(mirror) },
      { ticker: 'A', closes: dated(base) },
      { ticker: 'D', closes: null },
    ]);
    expect(pairs.map((p) => [p.a, p.b])).toEqual([['A', 'B']]);
    expect(pairs[0]!.correlation).toBeCloseTo(1, 10);
  });

  it('keeps at most five pairs', () => {
    const many = Array.from({ length: 5 }, (_, k) => ({ ticker: `T${k}`, closes: dated(base.map((x) => x * (k + 1))) }));
    expect(correlatedPairs(many)).toHaveLength(CORRELATION_MAX_PAIRS);
  });
});
