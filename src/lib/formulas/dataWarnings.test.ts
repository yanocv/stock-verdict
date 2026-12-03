import { describe, it, expect } from 'vitest';
import type { FinancialPeriod } from '@/types';
import type { RatioCheck } from './ownRatios';
import { findDataWarnings, oneOffShare, sourcesFarApart } from './dataWarnings';

const check = (key: RatioCheck['key'], ours: number | null, yahoo: number | null): RatioCheck => ({ key, used: ours, ours, yahoo, disagree: true });
const p = (endDate: string, netIncome: number, unusualItems?: number | null): FinancialPeriod => ({ period: endDate, endDate, netIncome, unusualItems });

describe('sourcesFarApart', () => {
  it('flags opposite signs and gaps above the ratio, not timing-sized gaps', () => {
    expect(sourcesFarApart(11.5, -4.2, 1.5)).toBe(true); // Tokio Marine after its split
    expect(sourcesFarApart(347, 758, 1.5)).toBe(true); // Kioxia
    expect(sourcesFarApart(379.6, 304.6, 1.5)).toBe(false); // ANA: newer quarter in ours
    expect(sourcesFarApart(null, 5, 1.5)).toBe(false);
    expect(sourcesFarApart(0, 0, 1.5)).toBe(false);
  });
});

describe('oneOffShare', () => {
  it('compares unusual items with net income over the same four quarters', () => {
    const q = [p('2025-12-31', 100, 80), p('2026-03-31', 100, 0), p('2026-06-30', 100, 0), p('2026-09-30', 100, 50)];
    expect(oneOffShare({ incomeQuarterly: q, incomeAnnual: [] })?.share).toBeCloseTo(130 / 400, 6);
  });

  it('falls back to the latest annual statement, and is null without data or with a loss', () => {
    expect(oneOffShare({ incomeQuarterly: [], incomeAnnual: [p('2026-03-31', 3848, 407)] })?.share).toBeCloseTo(0.106, 3); // Toyota
    expect(oneOffShare({ incomeQuarterly: [], incomeAnnual: [p('2026-03-31', 100, null)] })).toBeNull();
    expect(oneOffShare({ incomeQuarterly: [], incomeAnnual: [p('2026-03-31', -50, 20)] })).toBeNull();
  });
});

describe('findDataWarnings', () => {
  const clean = { checks: [check('eps', 100, 105)], financials: { freeCashFlow: 1 }, history: null, financialCompany: false };

  it('is empty when the figures agree', () => {
    expect(findDataWarnings(clean)).toEqual([]);
  });

  it('lists each warning', () => {
    const w = findDataWarnings({
      checks: [check('eps', 311, 1189), check('pbRatio', 99.7, 2.38), check('sharesOutstanding', 242e6, 1212e6)],
      financials: { freeCashFlow: null },
      history: { incomeQuarterly: [], incomeAnnual: [p('2026-03-31', 100, 60)] },
      financialCompany: false,
    });
    expect(w.map((x) => x.code)).toEqual(['eps-sources', 'book-value-sources', 'shares-sources', 'one-off-profit', 'fcf-unknown']);
  });

  it('does not ask financials for free cash flow', () => {
    expect(findDataWarnings({ ...clean, financials: { freeCashFlow: null }, financialCompany: true })).toEqual([]);
  });
});
