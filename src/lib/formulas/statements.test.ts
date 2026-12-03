import { describe, it, expect } from 'vitest';
import type { FinancialMetrics } from '@/types';
import { completeFinancials, dividendPaidPerShare, dividendSourcesDisagree, withSustainableGrowth } from './statements';

const fin = { freeCashFlow: -34 } as FinancialMetrics;
const period = (endDate: string, freeCashFlow: number | null) => ({ period: endDate.slice(0, 4), endDate, freeCashFlow });

describe('completeFinancials', () => {
  it('uses the latest annual statement free cash flow', () => {
    const h = { cashFlowAnnual: [period('2025-03-31', 221), period('2026-03-31', 209)] };
    expect(completeFinancials(fin, h).freeCashFlow).toBe(209);
  });

  it('skips years without a value', () => {
    const h = { cashFlowAnnual: [period('2025-03-31', 221), period('2026-03-31', null)] };
    expect(completeFinancials(fin, h).freeCashFlow).toBe(221);
  });

  it("leaves FCF unknown when statements have operating cash flow but no FCF (capex missing), not Yahoo's quote figure", () => {
    const h = { cashFlowAnnual: [{ period: '2026', endDate: '2026-03-31', operatingCashFlow: 394_879, freeCashFlow: null }] };
    expect(completeFinancials({ ...fin, freeCashFlow: 57_674 }, h).freeCashFlow).toBeNull();
  });

  it('keeps the quote value without statements', () => {
    expect(completeFinancials(fin, null)).toEqual({ ...fin, epsBasis: 'yahoo' });
    expect(completeFinancials(fin, { cashFlowAnnual: [] })).toEqual({ ...fin, epsBasis: 'yahoo' });
  });
});

describe('completeFinancials: EPS against the statements', () => {
  const quote = { sharesOutstanding: 28_000, currentPrice: 577.5 };
  const income = (netIncome: number) => ({ cashFlowAnnual: [], incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome }] });

  it('replaces a Yahoo EPS that contradicts the statements (e.g. after a split)', () => {
    // Net income 531,000 ÷ 28,000 shares = 18.96; Yahoo says −4.29
    const f = completeFinancials({ ...fin, eps: -4.29, peRatio: null }, income(531_000), quote);
    expect(f.eps).toBeCloseTo(18.96, 2);
    expect(f.peRatio).toBeCloseTo(577.5 / 18.96, 1);
  });

  it('keeps a Yahoo EPS that roughly agrees (trailing vs annual may differ a little)', () => {
    const f = completeFinancials({ ...fin, eps: 24, peRatio: 24 }, income(531_000), quote);
    expect(f.eps).toBe(24);
  });

  it('ignores a statement row that contradicts itself (net income vs its own EPS)', () => {
    // Takeda FY2026: net income −152.39B but diluted EPS +119.64 in the same row
    const row = { cashFlowAnnual: [], incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome: -152_390, epsDiluted: 119.64 }] };
    const f = completeFinancials({ ...fin, eps: 22.6, peRatio: 325 }, row, { sharesOutstanding: 1_597, currentPrice: 7_353 });
    expect(f.eps).toBe(22.6);
    expect(f.peRatio).toBe(325);
  });

  it('still overrides when the row agrees with itself', () => {
    const row = { cashFlowAnnual: [], incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome: 531_000, epsDiluted: 18.9 }] };
    expect(completeFinancials({ ...fin, eps: -4.29, peRatio: null }, row, quote).eps).toBeCloseTo(18.96, 2);
  });

  it("drops Yahoo's growth and recomputes ROE when its 12-month figures are distorted", () => {
    // Mitsubishi Materials: Yahoo EPS 1,189 (one-off gain) vs 311 in the statement
    const h = {
      cashFlowAnnual: [],
      incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome: 40_581 }],
      balanceAnnual: [{ period: '2026', endDate: '2026-03-31', shareholderEquity: 736_109 }],
    };
    const f = completeFinancials({ ...fin, eps: 1188.85, epsGrowth: 629.7, roe: 22.3, peRatio: 3.3 }, h, { sharesOutstanding: 130.658, currentPrice: 3953 });
    expect(f.eps).toBeCloseTo(310.6, 1);
    expect(f.epsGrowth).toBeNull();
    expect(f.quarterlyEpsGrowth).toBe(629.7);
    expect(f.roe).toBeCloseTo(5.51, 2);
    // ...and the page keeps showing the quarterly figure after the growth step
    expect(withSustainableGrowth(f, 0.04).quarterlyEpsGrowth).toBe(629.7);
  });

  it('uses our own last-four-quarters EPS when the quarters are current', () => {
    const qtr = (endDate: string, netIncome: number) => ({ period: endDate, endDate, netIncome });
    const h = {
      cashFlowAnnual: [],
      incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome: 531_000 }],
      incomeQuarterly: [qtr('2025-12-31', 212_437), qtr('2026-03-31', 150_000), qtr('2026-06-30', 264_300), qtr('2026-09-30', 214_101)],
    };
    // Tokio Marine-like: Yahoo still shows the stale −4.21; quarters give 840,838 ÷ 28,000 = 30.03
    const f = completeFinancials({ ...fin, eps: -4.21, peRatio: null }, h, quote);
    expect(f.eps).toBeCloseTo(30.03, 2);
    expect(f.epsBasis).toBe('ttm');
    expect(f.peRatio).toBeCloseTo(577.5 / 30.03, 1);
  });

  it('falls back to the annual statement when our quarters contradict it', () => {
    const qtr = (endDate: string, netIncome: number) => ({ period: endDate, endDate, netIncome });
    const h = {
      cashFlowAnnual: [],
      incomeAnnual: [{ period: '2026', endDate: '2026-03-31', netIncome: 531_000 }],
      // A one-off gain in the latest quarter: 2,400,000 over four quarters, 4.5× the annual figure
      incomeQuarterly: [qtr('2025-12-31', 100_000), qtr('2026-03-31', 100_000), qtr('2026-06-30', 100_000), qtr('2026-09-30', 2_100_000)],
    };
    const f = completeFinancials({ ...fin, eps: 85, epsGrowth: 300, peRatio: 7 }, h, quote);
    expect(f.eps).toBeCloseTo(18.96, 2);
    expect(f.epsBasis).toBe('annual');
    expect(f.epsGrowth).toBeNull();
  });

  it('fills a missing EPS from the statements', () => {
    expect(completeFinancials({ ...fin, eps: null, peRatio: null }, income(531_000), quote).eps).toBeCloseTo(18.96, 2);
  });
});

describe('withSustainableGrowth', () => {
  const base = { peRatio: 11.4, epsGrowth: 85.8, pegRatio: 0.1 } as FinancialMetrics;

  it('uses the model growth for EPS growth, keeping the quarterly figure', () => {
    // JX Advanced Metals: one quarter +85.8%, model growth 4.5%
    const f = withSustainableGrowth(base, 0.045);
    expect(f.epsGrowth).toBeCloseTo(4.5, 6);
    expect(f.quarterlyEpsGrowth).toBe(85.8);
    // Below 5% growth PEG doesn't apply (slow grower): neutral
    expect(f.pegRatio).toBeNull();
  });

  it('computes PEG as P/E ÷ (growth + dividend yield) for growth of 5% or more', () => {
    const f = withSustainableGrowth({ ...base, dividendYield: 2 }, 0.08);
    expect(f.pegRatio).toBeCloseTo(11.4 / 10, 6);
  });

  it('gives no PEG when growth or P/E is not positive, and no growth without a model', () => {
    expect(withSustainableGrowth(base, -0.02).pegRatio).toBeNull();
    expect(withSustainableGrowth({ ...base, peRatio: null }, 0.05).pegRatio).toBeNull();
    const none = withSustainableGrowth(base, null);
    expect(none.epsGrowth).toBeNull();
    expect(none.pegRatio).toBeNull();
  });
});

describe('dividend per share cross-check', () => {
  const cf = (endDate: string, dividendsPaid: number | null) => ({ period: endDate.slice(0, 4), endDate, dividendsPaid });

  it('divides the latest annual dividends paid by shares (Yahoo reports them as negative)', () => {
    const h = { cashFlowAnnual: [cf('2025-03-31', -900), cf('2026-03-31', -1000)] };
    expect(dividendPaidPerShare(h, 10)).toBe(100);
  });

  it('is null without shares or a dividends line', () => {
    expect(dividendPaidPerShare({ cashFlowAnnual: [cf('2026-03-31', -1000)] }, 0)).toBeNull();
    expect(dividendPaidPerShare({ cashFlowAnnual: [cf('2026-03-31', null)] }, 10)).toBeNull();
  });

  it('completeFinancials sets dividendPerSharePaid when the quote has shares', () => {
    const h = { cashFlowAnnual: [cf('2026-03-31', -500)] };
    const f = completeFinancials({ freeCashFlow: null, eps: null } as FinancialMetrics, h, { sharesOutstanding: 10, currentPrice: 1000 });
    expect(f.dividendPerSharePaid).toBe(50);
  });

  it('flags sources more than 25% apart, or one zero and one not', () => {
    expect(dividendSourcesDisagree({ dividendPerShare: 100, dividendPerSharePaid: 105.57 })).toBe(false); // Toyota
    expect(dividendSourcesDisagree({ dividendPerShare: 66, dividendPerSharePaid: 24.09 })).toBe(true); // DeNA
    expect(dividendSourcesDisagree({ dividendPerShare: 96, dividendPerSharePaid: 0 })).toBe(true);
    expect(dividendSourcesDisagree({ dividendPerShare: 0, dividendPerSharePaid: 0 })).toBe(false);
    expect(dividendSourcesDisagree({ dividendPerShare: 100, dividendPerSharePaid: null })).toBe(false);
  });
});
