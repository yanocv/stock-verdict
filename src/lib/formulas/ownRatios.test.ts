import { describe, it, expect } from 'vitest';
import type { ChartDataPoint, FinancialHistory, FinancialMetrics, FinancialPeriod } from '@/types';
import {
  adjustedBeta, averageEquity, figuresDisagree, latestAnnual, statementShares, trailingTwelveMonths, twelveMonths, weeklyBeta, withOwnRatios, type OwnRatioInputs,
} from './ownRatios';

const q = (endDate: string, netIncome: number | null, extra: Partial<FinancialPeriod> = {}): FinancialPeriod => ({
  period: endDate, endDate, netIncome, ...extra,
});

// Toyota, four quarters to Sep 2026 (¥ billions)
const toyotaQuarters = [
  q('2025-09-30', 932.081),
  q('2025-12-31', 1257.465),
  q('2026-03-31', 817.207),
  q('2026-06-30', 1477.044),
  q('2026-09-30', 759.402),
];

describe('trailingTwelveMonths', () => {
  it('adds the last four consecutive quarters', () => {
    const ttm = trailingTwelveMonths(toyotaQuarters, (p) => p.netIncome);
    expect(ttm?.value).toBeCloseTo(4311.118, 3);
    expect(ttm?.basis).toBe('ttm');
    expect(ttm?.endDate).toBe('2026-09-30');
  });

  it('is null with fewer than four quarters, a missing value, or a gap', () => {
    expect(trailingTwelveMonths(toyotaQuarters.slice(0, 3), (p) => p.netIncome)).toBeNull();
    expect(trailingTwelveMonths([...toyotaQuarters.slice(0, 4), q('2026-09-30', null)], (p) => p.netIncome)).toBeNull();
    const gap = [q('2025-03-31', 1), q('2025-06-30', 1), q('2025-09-30', 1), q('2026-03-31', 1)];
    expect(trailingTwelveMonths(gap, (p) => p.netIncome)).toBeNull();
  });
});

describe('twelveMonths', () => {
  it('prefers the quarters when they are at least as recent as the annual statement', () => {
    const h = { incomeQuarterly: toyotaQuarters, incomeAnnual: [q('2026-03-31', 3848.098)] };
    expect(twelveMonths(h, (p) => p.netIncome)?.basis).toBe('ttm');
  });

  it('falls back to the latest annual figure', () => {
    const h = { incomeQuarterly: toyotaQuarters.slice(0, 2), incomeAnnual: [q('2025-03-31', 4765), q('2026-03-31', 3848.098)] };
    expect(twelveMonths(h, (p) => p.netIncome)).toEqual({ value: 3848.098, basis: 'annual', endDate: '2026-03-31' });
    expect(latestAnnual([], (p) => p.netIncome)).toBeNull();
  });
});

describe('averageEquity and statementShares', () => {
  it('averages the latest equity with the one a year earlier', () => {
    const h = {
      balanceAnnual: [q('2025-09-30', null, { shareholderEquity: 100 })],
      balanceQuarterly: [q('2026-06-30', null, { shareholderEquity: 110 }), q('2026-09-30', null, { shareholderEquity: 120 })],
    };
    expect(averageEquity(h)).toBe(110);
  });

  it('uses the latest equity alone when there is no year-earlier one', () => {
    expect(averageEquity({ balanceAnnual: [q('2026-03-31', null, { shareholderEquity: 736_109 })], balanceQuarterly: [] })).toBe(736_109);
    expect(averageEquity({ balanceAnnual: [], balanceQuarterly: [] })).toBeNull();
  });

  it('takes the newest balance-sheet share count', () => {
    const h = {
      balanceAnnual: [q('2026-03-31', null, { sharesOutstanding: 13_033 })],
      balanceQuarterly: [q('2026-09-30', null, { sharesOutstanding: 11_778 })],
    };
    expect(statementShares(h)).toBe(11_778);
  });
});

describe('weeklyBeta', () => {
  // 120 weeks of Friday closes; the stock moves exactly 1.5× the index each week
  const series = (moves: number[]) => {
    let price = 100;
    return moves.map((m, i) => {
      price *= 1 + m;
      return { date: new Date(Date.UTC(2024, 0, 5) + i * 7 * 86_400_000).toISOString(), close: price } as ChartDataPoint;
    });
  };
  const indexMoves = Array.from({ length: 120 }, (_, i) => (i % 3 === 0 ? 0.02 : i % 3 === 1 ? -0.01 : 0.005));

  it('is the slope of stock returns on index returns', () => {
    expect(weeklyBeta(series(indexMoves.map((m) => 1.5 * m)), series(indexMoves))).toBeCloseTo(1.5, 6);
  });

  it('needs at least a year of weeks', () => {
    expect(weeklyBeta(series(indexMoves.slice(0, 30)), series(indexMoves.slice(0, 30)))).toBeNull();
    expect(weeklyBeta(null, series(indexMoves))).toBeNull();
  });
});

describe('adjustedBeta', () => {
  it('moves the measured beta a third of the way toward 1', () => {
    expect(adjustedBeta(2.18)).toBeCloseTo(1.7867, 4); // Fujikura
    expect(adjustedBeta(0.45)).toBeCloseTo(0.6333, 4);
    expect(adjustedBeta(1)).toBe(1);
    expect(adjustedBeta(null)).toBeNull();
  });
});

describe('figuresDisagree', () => {
  it('flags more than 10% apart or opposite signs', () => {
    expect(figuresDisagree('eps', 366, 345)).toBe(false);
    expect(figuresDisagree('eps', 18.9, -4.21)).toBe(true); // Tokio Marine stale EPS after its split
    expect(figuresDisagree('pbRatio', 1.2, -0.5)).toBe(true);
    expect(figuresDisagree('peRatio', 20, 25)).toBe(true);
  });

  it('never flags figures Yahoo measures differently', () => {
    expect(figuresDisagree('beta', 0.9, -0.1)).toBe(false);
    expect(figuresDisagree('revenueGrowth', 11, -3)).toBe(false);
    expect(figuresDisagree('payoutRatio', 25, 60)).toBe(false);
  });

  it('ignores percent figures within 1 point, and unknown values', () => {
    expect(figuresDisagree('dividendYield', 2.9, 2.5)).toBe(false);
    expect(figuresDisagree('roe', 11.6, 9)).toBe(true);
    expect(figuresDisagree('roe', null, 9)).toBe(false);
  });
});

describe('withOwnRatios', () => {
  const yahoo = {
    eps: 345.15, peRatio: 9.9, pbRatio: 1.08, psRatio: 0.8, roe: 11.6, operatingMargin: 7.4, netProfitMargin: 7.6,
    debtToEquity: 1.08, currentRatio: 1.2, dividendYield: 2.9, payoutRatio: 29, revenueGrowth: 5, beta: 0.375,
  } as FinancialMetrics;
  const history = {
    incomeQuarterly: [
      q('2025-12-31', 1000, { revenue: 10_000, operatingIncome: 900 }),
      q('2026-03-31', 1000, { revenue: 10_000, operatingIncome: 900 }),
      q('2026-06-30', 1000, { revenue: 10_000, operatingIncome: 900 }),
      q('2026-09-30', 1000, { revenue: 10_000, operatingIncome: 900 }),
    ],
    incomeAnnual: [q('2025-03-31', 3000, { revenue: 36_000 }), q('2026-03-31', 3800, { revenue: 40_000 })],
    balanceAnnual: [q('2025-09-30', null, { shareholderEquity: 18_000 })],
    balanceQuarterly: [q('2026-09-30', null, { shareholderEquity: 22_000, sharesOutstanding: 100 })],
    cashFlowAnnual: [], cashFlowQuarterly: [],
  } as FinancialHistory;
  const balanceSheet = { shareholderEquity: 22_000, totalDebt: 11_000, totalCurrentAssets: 300, totalCurrentLiabilities: 200 };
  const run = (over: Partial<FinancialMetrics> = {}, eq: OwnRatioInputs['balanceSheet'] = balanceSheet) =>
    withOwnRatios({
      financials: { ...yahoo, eps: 40, dividendPerShare: 10, ...over },
      yahoo, history, balanceSheet: eq, quote: { currentPrice: 800, sharesOutstanding: 100 }, epsBasis: 'ttm',
    });

  it('calculates every ratio from the raw figures', () => {
    const { financials: f } = run();
    expect(f.peRatio).toBe(20); // 800 ÷ 40
    expect(f.pbRatio).toBeCloseTo(800 / 220, 6); // BPS = 22,000 ÷ 100
    expect(f.psRatio).toBe(2); // 80,000 ÷ 40,000 (four quarters)
    expect(f.roe).toBe(20); // 4,000 ÷ average(18,000, 22,000)
    expect(f.operatingMargin).toBe(9);
    expect(f.netProfitMargin).toBe(10);
    expect(f.debtToEquity).toBe(0.5);
    expect(f.currentRatio).toBe(1.5);
    expect(f.dividendYield).toBe(1.25);
    expect(f.payoutRatio).toBe(25);
    expect(f.revenueGrowth).toBeCloseTo(11.11, 2); // 40,000 ÷ 36,000 − 1
  });

  it("uses Yahoo's D/E when the debt is unknown, and never reads it as 0", () => {
    const unknownDebt = { ...balanceSheet, totalDebt: null };
    expect(run({}, unknownDebt).financials.debtToEquity).toBe(1.08);
    const de = run({}, unknownDebt).checks.find((c) => c.key === 'debtToEquity')!;
    expect(de.ours).toBeNull();
    expect(de.used).toBe(1.08);
    // Negative equity: no meaningful D/E, whatever the debt
    expect(run({}, { ...unknownDebt, shareholderEquity: -100 }).financials.debtToEquity).toBeNull();
  });

  it("keeps Yahoo's value only where ours can't be calculated", () => {
    const { financials: f, checks } = run();
    expect(f.beta).toBe(0.375); // no price history given
    const beta = checks.find((c) => c.key === 'beta')!;
    expect(beta.ours).toBeNull();
    expect(beta.used).toBe(0.375);
    expect(beta.disagree).toBe(false);
  });

  it('gives no P/E for a loss instead of falling back to Yahoo', () => {
    const { financials: f } = run({ eps: -5 });
    expect(f.peRatio).toBeNull();
    expect(f.payoutRatio).toBeNull();
  });

  it('lists every comparison, flagging disagreements', () => {
    const { checks } = run();
    const pe = checks.find((c) => c.key === 'peRatio')!;
    expect(pe).toEqual({ key: 'peRatio', used: 20, ours: 20, yahoo: 9.9, disagree: true });
    expect(checks.find((c) => c.key === 'sharesOutstanding')).toMatchObject({ ours: 100, yahoo: 100, disagree: false });
  });
});
