import { describe, it, expect } from 'vitest';
import { evaluateLynch } from './lynchScore';
import type { FinancialMetrics, BalanceSheet } from '@/types';

const fastGrowerMetrics: FinancialMetrics = {
  eps: 3,
  roe: 20,
  netProfitMargin: 15,
  peRatio: 20,
  psRatio: 3,
  pegRatio: 0.7,
  pbRatio: 3,
  debtToEquity: 0.2,
  currentRatio: 2.0,
  freeCashFlow: 150_000,
  operatingMargin: 18,
  revenueGrowth: 25,
  epsGrowth: 28,
  dividendYield: 0.5,
  payoutRatio: 10,
  beta: 1.1,
};

const weakGrowerMetrics: FinancialMetrics = {
  eps: 1,
  roe: 6,
  netProfitMargin: 3,
  peRatio: 20,
  psRatio: 1.5,
  pegRatio: 10,
  pbRatio: 2,
  debtToEquity: 0.8,
  currentRatio: 1.2,
  freeCashFlow: -30_000,
  operatingMargin: 4,
  revenueGrowth: 2,
  epsGrowth: 2,
  dividendYield: 0,
  payoutRatio: null,
  beta: 0.9,
};

const balanceSheet: BalanceSheet = {
  totalCurrentAssets: 1_000_000,
  totalCurrentLiabilities: 500_000,
  totalAssets: 3_000_000,
  totalLiabilities: 600_000,
  shareholderEquity: 2_400_000,
  longTermDebt: 480_000,
  totalDebt: 480_000,
  cash: 200_000,
  retainedEarnings: 1_000_000,
};

describe('evaluateLynch', () => {
  it('returns BUY for a fast-grower with low PEG priced below its Lynch value', () => {
    // Lynch value 3 × 25 = 75; price 60
    const result = evaluateLynch(fastGrowerMetrics, balanceSheet, { currentPrice: 60 });
    expect(result.lens).toBe('lynch');
    expect(result.recommendation).toBe('BUY');
  });

  it('returns AVOID or WAIT for a slow grower with high PEG', () => {
    const result = evaluateLynch(weakGrowerMetrics, balanceSheet);
    expect(['AVOID', 'WAIT']).toContain(result.recommendation);
  });

  it('includes 5 checks', () => {
    const result = evaluateLynch(fastGrowerMetrics, balanceSheet);
    expect(result.checks).toHaveLength(5);
  });

  it('provides a non-empty summary mentioning the Lynch category', () => {
    const result = evaluateLynch(fastGrowerMetrics, balanceSheet);
    expect(result.summary).toBeTruthy();
    expect(result.summary.toLowerCase()).toContain('lynch');
  });

  it('returns WAIT for the same stock priced above its Lynch value', () => {
    expect(evaluateLynch(fastGrowerMetrics, balanceSheet, { currentPrice: 80 }).recommendation).toBe('WAIT');
  });

  it('calculates fair value via Lynch formula', () => {
    const result = evaluateLynch(fastGrowerMetrics, balanceSheet);
    // EPS=3, growth 28 counted at most 25 → 3×25=75
    expect(result.fairValue).toBeCloseTo(75);
  });

  it('gives no fair value for a slow grower (growth below 5%)', () => {
    const result = evaluateLynch({ ...fastGrowerMetrics, epsGrowth: 4.5, quarterlyEpsGrowth: 85.8 }, balanceSheet);
    expect(result.fairValue).toBeNull();
    expect(result.fairValueNote).toBe('slow-grower');
    expect(result.checks.find((c) => c.label === 'Positive EPS growth')!.value).toContain('85.8');
  });

  it('applies the method inside the growth band', () => {
    const result = evaluateLynch({ ...fastGrowerMetrics, epsGrowth: 10 }, balanceSheet);
    expect(result.fairValue).toBeCloseTo(30);
    expect(result.fairValueNote).toBeNull();
  });

  it('returns WAIT when exactly 2–3 checks pass', () => {
    const waitMetrics: FinancialMetrics = {
      ...fastGrowerMetrics,
      pegRatio: 2.5,        // fails PEG < 1.0
      debtToEquity: 0.5,    // fails D/E < 0.33
      freeCashFlow: -5_000, // fails positive FCF
    };
    const result = evaluateLynch(waitMetrics, balanceSheet);
    expect(result.recommendation).toBe('WAIT');
  });

  it('returns null fairValue when eps is zero', () => {
    const noEpsMetrics: FinancialMetrics = { ...fastGrowerMetrics, eps: 0 };
    const result = evaluateLynch(noEpsMetrics, balanceSheet);
    expect(result.fairValue).toBeNull();
  });

  it('returns null fairValue when epsGrowth is zero', () => {
    const noGrowthMetrics: FinancialMetrics = { ...fastGrowerMetrics, epsGrowth: 0 };
    const result = evaluateLynch(noGrowthMetrics, balanceSheet);
    expect(result.fairValue).toBeNull();
  });

  it('shows N/A for PEG value when pegRatio is null', () => {
    const nullPegMetrics: FinancialMetrics = { ...fastGrowerMetrics, pegRatio: null };
    const result = evaluateLynch(nullPegMetrics, balanceSheet);
    const pegCheck = result.checks.find((c) => c.label === 'PEG Ratio < 1.0');
    expect(pegCheck?.value).toBe('N/A');
  });

  it('shows N/A for D/E value when debtToEquity is null', () => {
    const nullDeMetrics: FinancialMetrics = { ...fastGrowerMetrics, debtToEquity: null };
    const result = evaluateLynch(nullDeMetrics, balanceSheet);
    const deCheck = result.checks.find((c) => c.label === 'Debt/Equity < 0.33');
    expect(deCheck?.value).toBe('N/A');
  });

  it('shows N/A for P/E value when peRatio is null', () => {
    const nullPeMetrics: FinancialMetrics = { ...fastGrowerMetrics, peRatio: null };
    const result = evaluateLynch(nullPeMetrics, balanceSheet);
    const peCheck = result.checks.find((c) => c.label === 'P/E below EPS growth rate');
    expect(peCheck?.value).toBe('N/A');
  });
});
