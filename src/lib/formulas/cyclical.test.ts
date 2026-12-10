import { describe, it, expect } from 'vitest';
import type { FinancialMetrics } from '@/types';
import { cyclicalEarnings, cyclicalValuationFinancials, isCyclical, normalizedEarnings } from './cyclical';

// Kioxia (¥ billions): a loss year, then the memory upswing
const kioxia = {
  incomeAnnual: [
    { period: '2024', endDate: '2024-03-31', netIncome: -243.728 },
    { period: '2025', endDate: '2025-03-31', netIncome: 272.315 },
    { period: '2026', endDate: '2026-03-31', netIncome: 554.49 },
  ],
};

describe('isCyclical', () => {
  it("goes by Yahoo's industry name", () => {
    expect(isCyclical({ industry: 'Semiconductors' })).toBe(true);
    expect(isCyclical({ industry: 'Marine Shipping' })).toBe(true);
    expect(isCyclical({ industry: 'Oil & Gas E&P' })).toBe(true);
    expect(isCyclical({ industry: 'Residential Construction' })).toBe(true); // Haseko, Sekisui House
    expect(isCyclical({ industry: 'Engineering & Construction' })).toBe(false);
    expect(isCyclical({ industry: 'Airlines' })).toBe(true); // ANA, JAL
    expect(isCyclical({ industry: 'Specialty Chemicals' })).toBe(false);
    expect(isCyclical({ industry: 'Auto Manufacturers' })).toBe(false);
    expect(isCyclical({ industry: '' })).toBe(false);
  });

  it('also by ticker where Yahoo files a cyclical under another industry', () => {
    // Mitsui Kinzoku: non-ferrous metals, Yahoo says "Conglomerates"
    expect(isCyclical({ industry: 'Conglomerates', ticker: '5706.T' })).toBe(true);
    // the trading houses stay out
    expect(isCyclical({ industry: 'Conglomerates', ticker: '8058.T' })).toBe(false);
  });
});

describe('normalizedEarnings', () => {
  it('averages annual net income and divides by today’s shares', () => {
    const n = normalizedEarnings(kioxia, 1.598174391);
    expect(n?.years).toBe(3);
    expect(n?.eps).toBeCloseTo((-243.728 + 272.315 + 554.49) / 3 / 1.598174391, 6); // ≈ ¥121
  });

  it('uses at most the latest 5 years', () => {
    const rows = [2019, 2020, 2021, 2022, 2023, 2024].map((y, i) => ({ period: String(y), endDate: `${y}-03-31`, netIncome: i === 0 ? 1000 : 10 }));
    expect(normalizedEarnings({ incomeAnnual: rows }, 1)).toEqual({ eps: 10, years: 5 });
  });

  it('needs at least 3 years and positive shares', () => {
    expect(normalizedEarnings({ incomeAnnual: kioxia.incomeAnnual.slice(1) }, 1.6)).toBeNull();
    expect(normalizedEarnings(kioxia, 0)).toBeNull();
    expect(normalizedEarnings(null, 1.6)).toBeNull();
  });
});

describe('cyclicalEarnings', () => {
  it('uses the cycle average when it is below trailing EPS (a peak: Kioxia)', () => {
    expect(cyclicalEarnings(347, { eps: 121, years: 3 })).toEqual({ eps: 121, average: 121, years: 3, basis: 'average' });
  });

  it('uses trailing EPS when the short average is itself a peak (shipping after the 2022 boom)', () => {
    expect(cyclicalEarnings(804, { eps: 1233, years: 4 })).toEqual({ eps: 804, average: 1233, years: 4, basis: 'trailing' });
  });

  it('uses trailing EPS with too few years, and the average without trailing EPS', () => {
    expect(cyclicalEarnings(347, null)).toEqual({ eps: 347, average: null, years: null, basis: 'trailing' });
    expect(cyclicalEarnings(null, { eps: 50, years: 4 })).toMatchObject({ eps: 50, basis: 'average' });
  });
});

describe('cyclicalValuationFinancials', () => {
  const f = { eps: 347, forwardEps: 3383, forwardEpsAnalysts: 14, nextYearEps: 4949, epsGrowth: 120, roe: 40 } as FinancialMetrics;

  it('uses the chosen EPS and drops forecasts and quarterly growth', () => {
    const v = cyclicalValuationFinancials(f, cyclicalEarnings(347, { eps: 121, years: 3 }));
    expect(v).toMatchObject({ eps: 121, forwardEps: null, forwardEpsAnalysts: null, nextYearEps: null, epsGrowth: null, roe: 40 });
  });
});

describe('normalizedEarnings with the annual report (CALCULATIONS §2.3.2)', () => {
  it('the report wins for its years; Yahoo fills the rest; at most 5 years', () => {
    const yahoo = {
      incomeAnnual: [
        { period: '2026', endDate: '2026-03-31T00:00:00.000Z', netIncome: 999 }, // replaced by the report's 100
        { period: '2025', endDate: '2025-03-31T00:00:00.000Z', netIncome: 50 },
        { period: '2020', endDate: '2020-03-31T00:00:00.000Z', netIncome: 7 }, // 6th year: dropped
      ],
    };
    const official = [
      { periodEnd: '2026-03-31', netIncome: 100 },
      { periodEnd: '2024-03-31', netIncome: 30 },
      { periodEnd: '2023-03-31', netIncome: null },
      { periodEnd: '2022-03-31', netIncome: 10 },
      { periodEnd: '2021-03-31', netIncome: 10 },
    ];
    // 100 (report), 50 (Yahoo), 30, 10, 10 → average 40
    expect(normalizedEarnings(yahoo, 2, official)).toEqual({ eps: 20, years: 5 });
  });
});
