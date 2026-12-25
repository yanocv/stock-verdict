import { describe, it, expect } from 'vitest';
import { evaluateGraham } from './grahamScore';
import type { FinancialMetrics, BalanceSheet } from '@/types';

const grahamFriendlyMetrics: FinancialMetrics = {
  eps: 5,
  roe: 15,
  netProfitMargin: 12,
  peRatio: 12,
  psRatio: 0.8,
  pegRatio: 1.0,
  pbRatio: 1.2,
  debtToEquity: 0.4,
  currentRatio: 2.5,
  freeCashFlow: 200_000,
  operatingMargin: 14,
  revenueGrowth: 5,
  epsGrowth: 5,
  dividendYield: 3,
  payoutRatio: 40,
  beta: 0.7,
};

const overvaluedMetrics: FinancialMetrics = {
  eps: 2,
  roe: 8,
  netProfitMargin: 5,
  peRatio: 40,
  psRatio: 6,
  pegRatio: 4,
  pbRatio: 5,
  debtToEquity: 1.8,
  currentRatio: 0.9,
  freeCashFlow: -50_000,
  operatingMargin: 6,
  revenueGrowth: 2,
  epsGrowth: 2,
  dividendYield: 0,
  payoutRatio: null,
  beta: 1.5,
};

const balanceSheet: BalanceSheet = {
  totalCurrentAssets: 2_500_000,
  totalCurrentLiabilities: 1_000_000,
  totalAssets: 5_000_000,
  totalLiabilities: 2_000_000,
  shareholderEquity: 3_000_000,
  longTermDebt: 500_000,
  totalDebt: 1_200_000,
  cash: 800_000,
  retainedEarnings: 1_500_000,
};

describe('evaluateGraham', () => {
  it('returns BUY for a Graham-friendly stock', () => {
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.lens).toBe('graham');
    expect(result.recommendation).toBe('BUY');
  });

  it('returns AVOID for an overvalued stock', () => {
    const result = evaluateGraham(overvaluedMetrics, balanceSheet, { currentPrice: 80 });
    expect(result.recommendation).toBe('AVOID');
  });

  it('returns 6 checks', () => {
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.checks).toHaveLength(6);
  });

  it('calculates fair value using Graham Number', () => {
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 });
    // EPS=5, BVPS=3,000,000 → result should be non-null
    expect(result.fairValue).not.toBeNull();
    expect(result.fairValue).toBeGreaterThan(0);
  });

  it('provides a non-empty summary', () => {
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.summary).toBeTruthy();
  });

  it('returns WAIT when 3–4 checks pass', () => {
    // Fail exactly 2 checks: P/E (18 > 15) and dividends (0) → 4 pass → WAIT
    const midMetrics: FinancialMetrics = {
      ...grahamFriendlyMetrics,
      peRatio: 18,      // fails P/E < 15
      dividendYield: 0, // fails pays-dividends
    };
    const result = evaluateGraham(midMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.recommendation).toBe('WAIT');
  });

  it('shows N/A for value when peRatio and pbRatio are null', () => {
    const nullMetrics: FinancialMetrics = {
      ...grahamFriendlyMetrics,
      peRatio: null,
      pbRatio: null,
    };
    const result = evaluateGraham(nullMetrics, balanceSheet, { currentPrice: 60 });
    const peCheck = result.checks.find((c) => c.label === 'P/E below sector fair (15)');
    const pbCheck = result.checks.find((c) => c.label === 'P/B Ratio < 1.5');
    expect(peCheck?.value).toBe('N/A');
    expect(pbCheck?.value).toBe('N/A');
  });

  it('returns null fairValue when there is no book value at all (no equity, no P/B)', () => {
    const zeroEquitySheet: BalanceSheet = { ...balanceSheet, shareholderEquity: 0 };
    const result = evaluateGraham({ ...grahamFriendlyMetrics, pbRatio: null }, zeroEquitySheet, { currentPrice: 60 });
    expect(result.fairValue).toBeNull();
    expect(result.buyBelow).toBeNull();
  });

  it('returns null fairValue when eps is zero or negative', () => {
    const noEpsMetrics: FinancialMetrics = { ...grahamFriendlyMetrics, eps: 0 };
    const result = evaluateGraham(noEpsMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.fairValue).toBeNull();
  });

  it("uses the Graham number as buy-below, not a share of today's price", () => {
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60, sharesOutstanding: 100_000 });
    expect(result.buyBelow).toBe(result.fairValue);
    // Priced above the Graham number: a good fit, but WAIT
    const pricey = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: result.fairValue! + 1, sharesOutstanding: 100_000 });
    expect(pricey.recommendation).toBe('WAIT');
  });

  it("compares P/E with the sector's fair P/E", () => {
    const m = { ...grahamFriendlyMetrics, peRatio: 18 };
    expect(evaluateGraham(m, balanceSheet, { currentPrice: 60 }, { fairPe: 22 }).checks[0]!.passed).toBe(true);
    expect(evaluateGraham(m, balanceSheet, { currentPrice: 60 }, { fairPe: 14 }).checks[0]!.passed).toBe(false);
  });

  it('accepts net cash or a current ratio above 1.5', () => {
    const label = 'Net cash or current ratio > 1.5';
    const netDebt = { ...balanceSheet, cash: 100, totalDebt: 1_000 };
    expect(evaluateGraham({ ...grahamFriendlyMetrics, currentRatio: 1.6 }, netDebt, { currentPrice: 60 }).checks.find((c) => c.label === label)!.passed).toBe(true);
    expect(evaluateGraham({ ...grahamFriendlyMetrics, currentRatio: 1.2 }, netDebt, { currentPrice: 60 }).checks.find((c) => c.label === label)!.passed).toBe(false);
    const netCash = { ...balanceSheet, cash: 2_000, totalDebt: 1_000 };
    expect(evaluateGraham({ ...grahamFriendlyMetrics, currentRatio: 1.2 }, netCash, { currentPrice: 60 }).checks.find((c) => c.label === label)!.value).toBe('Net cash');
  });

  it('does not count net cash when the debt is unknown', () => {
    const label = 'Net cash or current ratio > 1.5';
    const unknownDebt = { ...balanceSheet, cash: 2_000, totalDebt: null };
    const check = evaluateGraham({ ...grahamFriendlyMetrics, currentRatio: 1.2 }, unknownDebt, { currentPrice: 60 }).checks.find((c) => c.label === label)!;
    expect(check.passed).toBe(false);
    expect(check.value).toBe('1.20');
  });

  it('requires a profit in each of the last 4 years', () => {
    const inc = (ni: number[]) => ({ incomeAnnual: ni.map((v, i) => ({ period: String(2023 + i), endDate: `${2023 + i}-03-31`, netIncome: v })) });
    const label = 'Profit in each of the last 4 years';
    const ok = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 }, { history: inc([5, 6, 7, 8]) });
    expect(ok.checks.find((c) => c.label === label)).toMatchObject({ passed: true, value: '4/4' });
    const loss = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60 }, { history: inc([5, -1, 7, 8]) });
    expect(loss.checks.find((c) => c.label === label)).toMatchObject({ passed: false, value: '3/4' });
  });

  it('adds the TSE reform check only when below book value with ROE of at least 8%', () => {
    const below = evaluateGraham({ ...grahamFriendlyMetrics, pbRatio: 0.7, roe: 9 }, balanceSheet, { currentPrice: 60 });
    expect(below.checks).toHaveLength(7);
    expect(below.checks.at(-1)!.passed).toBe(true);
    expect(evaluateGraham({ ...grahamFriendlyMetrics, pbRatio: 0.7, roe: 5 }, balanceSheet, { currentPrice: 60 }).checks).toHaveLength(6);
  });
});

describe('Graham number uses book value per share', () => {
  it('divides equity by shares outstanding', () => {
    // Equity 3,000,000 ÷ 100,000 shares = BVPS 30; EPS 5 → √(22.5 × 5 × 30) ≈ 58.09
    const result = evaluateGraham(grahamFriendlyMetrics, balanceSheet, { currentPrice: 60, sharesOutstanding: 100_000 });
    expect(result.fairValue).toBeCloseTo(Math.sqrt(22.5 * grahamFriendlyMetrics.eps! * (balanceSheet.shareholderEquity / 100_000)), 6);
  });

  it('falls back to price ÷ P/B without a share count', () => {
    const result = evaluateGraham(grahamFriendlyMetrics, { ...balanceSheet, shareholderEquity: 0 }, { currentPrice: 60 });
    const bvps = 60 / grahamFriendlyMetrics.pbRatio!;
    expect(result.fairValue).toBeCloseTo(Math.sqrt(22.5 * grahamFriendlyMetrics.eps! * bvps), 6);
  });
});
