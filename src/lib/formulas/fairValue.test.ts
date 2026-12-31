import { describe, it, expect } from 'vitest';
import { estimateFairValue, pbRoeFairValue, isFinancialCompany, hasNonOperatingEarnings } from './fairValue';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

const { pbRoeBeta, equityRiskPremium, sanityCap } = DEFAULT_ENGINE_PARAMS.dcf;
const benchmarks = { pe: { cheap: 10, fair: 15, expensive: 25 } };
const dcf = (
  baseCase: number | null,
  cashFlowBasis: 'fcf' | 'earnings' | null = 'fcf',
  sensitivityTable: Array<Array<{ wacc: number; growthRate: number; fairValue: number }>> = []
) => ({
  baseCase,
  cashFlowBasis,
  riskFreeRate: 0.03,
  currencyMismatch: null,
  sensitivityTable,
});
// 5×5 grid whose cell (row, col) is worth `fn(row, col)`: rows = discount rate −2…+2 pt, cols = growth −2…+2 pt
const grid = (fn: (row: number, col: number) => number) =>
  [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => ({ wacc: 0, growthRate: 0, fairValue: fn(r, c) })));
const industrial = { sector: 'Industrials', sharesOutstanding: 100 };

describe('estimateFairValue', () => {
  it('passes the DCF value through when it agrees with earnings', () => {
    // EPS 10 × fair P/E 15 = 150; DCF 200 is under the 1.5× cap (225)
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 }, history: null, dcf: dcf(200), benchmarks });
    expect(fv).toEqual({ value: 200, method: 'dcf-fcf', modelValue: 200, multiplesValue: 150, adjustment: null, bear: null, bull: null, unavailableReason: null, noValueReason: null });
  });

  it('caps a DCF value far above what earnings support', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 }, history: null, dcf: dcf(600, 'earnings'), benchmarks });
    expect(fv.value).toBe(150 * sanityCap);
    expect(fv.adjustment).toBe('capped');
    expect(fv.method).toBe('dcf-earnings');
  });

  // EPS can be inflated by one-off gains; raising would invent bargains
  it('keeps a DCF value below what earnings suggest', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 }, history: null, dcf: dcf(20), benchmarks });
    expect(fv.value).toBe(20);
    expect(fv.adjustment).toBeNull();
  });

  it('caps on FCF per share instead of EPS when FCF persistently exceeds earnings', () => {
    // EPS 10 → 150 × 1.5 = 225 would cap; FCF/share 30 → 450 × 1.5 = 675 does not
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 }, history: null, dcf: { ...dcf(600), persistentFcfPerShare: 30 }, benchmarks });
    expect(fv.value).toBe(600);
    expect(fv.multiplesValue).toBe(450);
    expect(fv.adjustment).toBeNull();
  });

  it('leaves the value unbounded when EPS is not positive', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: -5, beta: 1, eps: -3 }, history: null, dcf: dcf(600), benchmarks });
    expect(fv.value).toBe(600);
    expect(fv.multiplesValue).toBeNull();
  });

  it('gives no value when the DCF has none', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 }, history: null, dcf: dcf(null, null), benchmarks });
    expect(fv.value).toBeNull();
    expect(fv.multiplesValue).toBe(150);
  });

  it('gives no value for ADRs with financials in another currency', () => {
    const fv = estimateFairValue({
      overview: industrial,
      financials: { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 },
      history: null,
      dcf: { ...dcf(200), currencyMismatch: { price: 'USD', financial: 'TWD' } },
      benchmarks,
    });
    expect(fv.value).toBeNull();
  });

  it('values banks from book value and ROE, ignoring the DCF', () => {
    const history = { incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: 20_000 }] };
    const fv = estimateFairValue({
      overview: { sector: 'Financial Services', sharesOutstanding: 100 },
      financials: { operatingMargin: 10, netProfitMargin: 8, roe: 10, beta: 0.35, eps: 20 },
      history,
      dcf: dcf(9_999),
      benchmarks,
    });
    expect(fv.method).toBe('pb-roe');
    // BVPS 200; cost of equity 3% + 1.0 (sector beta, not the measured 0.35) × 5.5% = 8.5%; P/B = (10% − 3%) ÷ (8.5% − 3%)
    const coe = 0.03 + pbRoeBeta * equityRiskPremium;
    expect(fv.modelValue).toBeCloseTo(200 * (0.10 - 0.03) / (coe - 0.03), 6);
  });

  // Owner, 2026-12-09 (5ad option C): one cost of equity for all P/B–ROE companies
  it('values every bank at the same sector beta, whatever its measured beta', () => {
    const history = { incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: 20_000 }] };
    const bank = (beta: number) => estimateFairValue({
      overview: { sector: 'Financial Services', sharesOutstanding: 100 },
      financials: { operatingMargin: 10, netProfitMargin: 8, roe: 10, beta, eps: 20 },
      history, dcf: dcf(null, null), benchmarks,
    }).modelValue;
    expect(bank(0.35)).toBeCloseTo(bank(1.6)!, 6);
  });
});

describe('pbRoeFairValue', () => {
  const balanceAnnual = [
    { period: '2025', endDate: '', shareholderEquity: 1_000 },
    { period: '2026', endDate: '', shareholderEquity: 1_000 },
  ];

  it('derives ROE from recent years when the latest ROE is missing', () => {
    const incomeAnnual = [
      { period: '2025', endDate: '', netIncome: 80 },
      { period: '2026', endDate: '', netIncome: 120 },
    ];
    const withHistoryRoe = pbRoeFairValue({ financials: { roe: null, beta: 1 }, history: { incomeAnnual, balanceAnnual }, sharesOutstanding: 10, riskFreeRate: 0.03 });
    const withGivenRoe = pbRoeFairValue({ financials: { roe: 10, beta: 1 }, history: { incomeAnnual, balanceAnnual }, sharesOutstanding: 10, riskFreeRate: 0.03 });
    expect(withHistoryRoe).toBeCloseTo(withGivenRoe!, 6); // both ROE 10%
  });

  it('returns null when ROE does not beat long-run growth', () => {
    expect(pbRoeFairValue({ financials: { roe: 2, beta: 1 }, history: { incomeAnnual: [], balanceAnnual }, sharesOutstanding: 10, riskFreeRate: 0.03 })).toBeNull();
  });

  it('returns null without book value', () => {
    expect(pbRoeFairValue({ financials: { roe: 10, beta: 1 }, history: null, sharesOutstanding: 10, riskFreeRate: 0.03 })).toBeNull();
  });
});

describe('isFinancialCompany', () => {
  it('matches the Financial Services sector only', () => {
    expect(isFinancialCompany({ sector: 'Financial Services' })).toBe(true);
    expect(isFinancialCompany({ sector: 'Industrials' })).toBe(false);
  });
});

describe('why there is no fair value (noValueReason)', () => {
  const fin = { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 };
  const bank = { sector: 'Financial Services', industry: 'Banks - Regional', sharesOutstanding: 100 };
  const equity = (e: number) => ({ incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: e }] });

  it('no cash-flow base: no profit and no positive free cash flow', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { ...fin, eps: -3, roe: -5, netProfitMargin: -4, operatingMargin: -2 }, history: null, dcf: dcf(null, null), benchmarks });
    expect(fv.noValueReason).toBe('no-profit-or-cash');
  });

  it('a base but no value: only a missing share count (debt is no longer subtracted)', () => {
    const fv = estimateFairValue({ overview: industrial, financials: fin, history: null, dcf: dcf(null, 'fcf'), benchmarks });
    expect(fv.noValueReason).toBe('missing-data');
  });

  it('currency mismatch and non-operating profit keep their reason', () => {
    const adr = estimateFairValue({ overview: industrial, financials: fin, history: null, dcf: { ...dcf(null, null), currencyMismatch: { price: 'USD', statements: 'TWD' } as never }, benchmarks });
    expect(adr.noValueReason).toBe('currency-mismatch');
    const softbank = estimateFairValue({ overview: industrial, financials: { ...fin, operatingMargin: -11 }, history: null, dcf: dcf(500, 'earnings'), benchmarks });
    expect(softbank.noValueReason).toBe('non-operating-earnings');
  });

  it('bank with ROE at or below long-run growth', () => {
    const fv = estimateFairValue({ overview: bank, financials: { ...fin, roe: 0.5 }, history: equity(20_000), dcf: dcf(null, null), benchmarks });
    expect(fv.value).toBeNull();
    expect(fv.noValueReason).toBe('roe-too-low');
  });

  it('bank without book value: missing data', () => {
    const fv = estimateFairValue({ overview: bank, financials: fin, history: null, dcf: dcf(null, null), benchmarks });
    expect(fv.noValueReason).toBe('missing-data');
  });

  it('is null when there is a value', () => {
    const fv = estimateFairValue({ overview: industrial, financials: fin, history: null, dcf: dcf(120), benchmarks });
    expect(fv.noValueReason).toBeNull();
  });
});

describe('profit that does not come from operations (P15)', () => {
  // SoftBank Group, Oct 2026: operating margin −11.5%, net margin +62%, EPS ¥859 from investment gains
  const holding = { operatingMargin: -11.5, netProfitMargin: 61.6, roe: 32, beta: 0.93, eps: 859, forwardEps: 132, forwardEpsAnalysts: 8 };

  it('is detected when operations lose money but the company reports a profit', () => {
    expect(hasNonOperatingEarnings(holding)).toBe(true);
    expect(hasNonOperatingEarnings({ operatingMargin: 12, netProfitMargin: 8, eps: 10 })).toBe(false);
    expect(hasNonOperatingEarnings({ operatingMargin: -5, netProfitMargin: -9, eps: -2 })).toBe(false); // plain loss-maker
    expect(hasNonOperatingEarnings({ operatingMargin: null, netProfitMargin: 8, eps: 10 })).toBe(false); // unknown → no claim
  });

  it('gives no fair value, with the reason', () => {
    const fv = estimateFairValue({ overview: industrial, financials: holding, history: null, dcf: dcf(6835, 'earnings'), benchmarks });
    expect(fv.value).toBeNull();
    expect(fv.unavailableReason).toBe('non-operating-earnings');
  });

  it('does not apply to banks, which are valued on book value', () => {
    const history = { incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: 20_000 }] };
    const fv = estimateFairValue({
      overview: { sector: 'Financial Services', sharesOutstanding: 100 },
      financials: { ...holding, roe: 10 },
      history,
      dcf: dcf(null, null),
      benchmarks,
    });
    expect(fv.method).toBe('pb-roe');
    expect(fv.unavailableReason).toBeNull();
  });
});

describe('bear and bull values (P12)', () => {
  const fin = { operatingMargin: 10, netProfitMargin: 8, roe: 12, beta: 1, eps: 10 };
  // Value falls as the discount rate rises (row) and rises with growth (col)
  const table = grid((r, c) => 200 - 20 * (r - 2) + 10 * (c - 2));

  it('takes bear (rate +1, growth −2) and bull (rate −1, growth +2) from the DCF grid', () => {
    const fv = estimateFairValue({ overview: industrial, financials: { ...fin, eps: 100 }, history: null, dcf: dcf(200, 'fcf', table), benchmarks });
    expect(fv.bear).toBe(200 - 20 - 20); // 160
    expect(fv.bull).toBe(200 + 20 + 20); // 240
  });

  it('caps bear and bull like the base value, keeping bear ≤ value ≤ bull', () => {
    // Cap = 1.5 × EPS 10 × P/E 15 = 225
    const fv = estimateFairValue({ overview: industrial, financials: fin, history: null, dcf: dcf(200, 'fcf', table), benchmarks });
    expect(fv.value).toBe(200);
    expect(fv.bull).toBe(225);
    expect(fv.bear).toBe(160);
  });

  it('is null when the grid cell is invalid', () => {
    const fv = estimateFairValue({ overview: industrial, financials: fin, history: null, dcf: dcf(200, 'fcf', grid(() => 0)), benchmarks });
    expect(fv.bear).toBeNull();
    expect(fv.bull).toBeNull();
  });

  it('shifts the cost of equity ±1 pt for banks', () => {
    const history = { incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: 20_000 }] };
    const fv = estimateFairValue({
      overview: { sector: 'Financial Services', sharesOutstanding: 100 },
      financials: { ...fin, roe: 10, eps: 1_000 },
      history,
      dcf: dcf(null, null),
      benchmarks,
    });
    const coe = 0.03 + equityRiskPremium; // beta 1 (above the floor) × premium
    const bvps = 200;
    expect(fv.bear).toBeCloseTo(bvps * (0.10 - 0.03) / (coe + 0.01 - 0.03), 6);
    expect(fv.bull).toBeCloseTo(bvps * (0.10 - 0.03) / (coe - 0.01 - 0.03), 6);
  });
});

describe('P/B–ROE uses the lower of latest and average ROE', () => {
  // Equity 1,000 each year; net income 100 → 10% average ROE
  const history = {
    incomeAnnual: [{ period: '2025', endDate: '', netIncome: 100 }, { period: '2026', endDate: '', netIncome: 100 }],
    balanceAnnual: [{ period: '2025', endDate: '', shareholderEquity: 1_000 }, { period: '2026', endDate: '', shareholderEquity: 1_000 }],
  };
  const value = (roe: number | null) =>
    pbRoeFairValue({ financials: { roe, beta: 1 }, history, sharesOutstanding: 10, riskFreeRate: 0.03 });

  it('ignores a one-off jump in the latest ROE', () => {
    expect(value(20)).toBeCloseTo(value(10)!, 6); // latest 20% → average 10% used
  });

  it('uses the latest ROE when it is lower', () => {
    expect(value(8)!).toBeLessThan(value(10)!);
  });
});

describe('insurers are valued on earnings, banks on book value', () => {
  const fin = { operatingMargin: 10, netProfitMargin: 8, roe: 8, beta: 1, eps: 19, forwardEps: 34.5, forwardEpsAnalysts: 10 };
  const history = { incomeAnnual: [], balanceAnnual: [{ period: '2026', endDate: '', shareholderEquity: 20_000 }] };

  it('uses the DCF on earnings for an insurer', () => {
    const fv = estimateFairValue({
      overview: { sector: 'Financial Services', industry: 'Insurance - Property & Casualty', sharesOutstanding: 100 },
      financials: fin, history, dcf: dcf(400, 'earnings'), benchmarks,
    });
    expect(fv.method).toBe('dcf-earnings');
    expect(fv.modelValue).toBe(400);
  });

  it('keeps P/B–ROE for a bank', () => {
    const fv = estimateFairValue({
      overview: { sector: 'Financial Services', industry: 'Banks - Diversified', sharesOutstanding: 100 },
      financials: fin, history, dcf: dcf(400, 'earnings'), benchmarks,
    });
    expect(fv.method).toBe('pb-roe');
  });
});
