import { describe, it, expect } from 'vitest';
import type { ChartDataPoint, FinancialPeriod } from '@/types';
import { closeOn, peHistoryOf, valueMeasures, type ValueMeasureInputs } from './valueMeasures';

const bar = (date: string, close: number): ChartDataPoint => ({ date, open: close, high: close, low: close, close, volume: 1 });
// Net income for 1,000 shares: EPS × 1,000
const year = (endDate: string, eps: number, operatingIncome = 100): FinancialPeriod => ({ period: endDate.slice(0, 4), endDate, netIncome: eps * 1_000, operatingIncome });

// Fiscal years ending in March, a price on each year end
const annual = [year('2023-03-31', 100), year('2024-03-31', 125), year('2025-03-31', 200), year('2026-03-31', 250)];
const prices = [bar('2023-03-31', 1000), bar('2024-03-29', 1500), bar('2025-03-31', 2000), bar('2026-03-31', 3000)];

const input = (over: Partial<ValueMeasureInputs> = {}): ValueMeasureInputs => ({
  ticker: '7203.T',
  price: 3000,
  sharesOutstanding: 1_000,
  freeCashFlow: 150_000,
  peRatio: 15,
  pbRatio: 0.8,
  balanceSheet: { totalDebt: 500_000, cash: 200_000 },
  history: { incomeAnnual: annual, incomeQuarterly: [] },
  priceHistory: prices,
  financialCompany: false,
  currencyMismatch: false,
  ...over,
});

describe('valueMeasures', () => {
  it('FCF yield, EV/EBIT, P/E vs its own history and P/B under 1', () => {
    const v = valueMeasures(input({ history: { incomeAnnual: annual.map((y) => ({ ...y, operatingIncome: 330_000 })), incomeQuarterly: [] } }));
    // market value 3,000,000; FCF 150,000 → 5%
    expect(v.fcfYield).toBeCloseTo(0.05, 10);
    // EV 3,000,000 + 500,000 − 200,000 = 3,300,000 ÷ 330,000 = 10
    expect(v.evToEbit).toBeCloseTo(10, 10);
    // year-end market value ÷ net income: 10, 12, 10, 12 → median 11; today 15 is 36% above
    expect(v.peHistory).toEqual({ median: 11, years: 4 });
    expect(v.peVsHistory).toBeCloseTo(15 / 11 - 1, 10);
    expect(v.pbBelowOne).toBe(true);
  });

  it('skips FCF yield and EV/EBIT for financials, and everything per share on a currency mismatch', () => {
    const fin = valueMeasures(input({ financialCompany: true }));
    expect(fin.fcfYield).toBeNull();
    expect(fin.evToEbit).toBeNull();
    expect(fin.peHistory).not.toBeNull();
    const adr = valueMeasures(input({ currencyMismatch: true }));
    expect(adr).toMatchObject({ fcfYield: null, evToEbit: null, peHistory: null, peVsHistory: null });
  });

  it('no EV/EBIT on an operating loss, no P/B note outside Tokyo or at 1 and above', () => {
    const loss = { incomeAnnual: annual.map((y) => ({ ...y, operatingIncome: -5 })), incomeQuarterly: [] };
    expect(valueMeasures(input({ history: loss })).evToEbit).toBeNull();
    expect(valueMeasures(input({ ticker: 'AAPL' })).pbBelowOne).toBe(false);
    expect(valueMeasures(input({ pbRatio: 1 })).pbBelowOne).toBe(false);
    expect(valueMeasures(input({ pbRatio: null })).pbBelowOne).toBe(false);
  });

  it('gives no EV/EBIT when the debt is unknown', () => {
    const history = { incomeAnnual: annual.map((y) => ({ ...y, operatingIncome: 330_000 })), incomeQuarterly: [] };
    expect(valueMeasures(input({ history, balanceSheet: { totalDebt: null, cash: 200_000 } })).evToEbit).toBeNull();
  });

  it('P/E history needs 3 years with a profit and a price near the year end', () => {
    // a loss year and a year with no price within 10 days are left out
    const rows = [year('2023-03-31', -10), year('2024-03-31', 125), year('2025-03-31', 200), year('2026-03-31', 250)];
    const gappy = [bar('2024-03-15', 1500), bar('2025-03-31', 2000), bar('2026-03-31', 3000)];
    expect(peHistoryOf({ incomeAnnual: rows }, gappy, 1_000)).toBeNull();
    expect(peHistoryOf({ incomeAnnual: rows }, prices, 1_000)).toEqual({ median: 12, years: 3 });
    expect(peHistoryOf({ incomeAnnual: rows }, prices, 0)).toBeNull();
    expect(valueMeasures(input({ peRatio: null })).peVsHistory).toBeNull();
  });

  it('closeOn takes the last close on or up to 10 days before the date', () => {
    const p = [bar('2026-03-20', 1), bar('2026-03-27', 2), bar('2026-04-01', 3)];
    expect(closeOn(p, '2026-03-31')).toBe(2);
    expect(closeOn(p, '2026-03-10')).toBeNull();
  });
});
