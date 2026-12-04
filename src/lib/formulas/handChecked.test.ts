import { describe, it, expect } from 'vitest';
import type { FinancialHistory, FinancialMetrics } from '@/types';
import { completeFinancials } from './statements';
import { withOwnRatios } from './ownRatios';
import { HAND_CHECKED, yearEndShares, type HandCheckedCompany } from './handChecked.fixtures';

/**
 * Step 5w: our real pipeline code (completeFinancials → withOwnRatios) on the
 * company's own published figures must reproduce what the company printed.
 * Within 1%, except where our definition differs on purpose (EPS, below).
 */
function run(c: HandCheckedCompany) {
  const shares = yearEndShares(c);
  const quarter = (endDate: string) => ({ period: endDate, endDate, netIncome: c.netIncome / 4 });
  const fy = new Date(c.fiscalYearEnd);
  const qEnd = (monthsBack: number) => {
    const d = new Date(Date.UTC(fy.getUTCFullYear(), fy.getUTCMonth() - monthsBack + 1, 0));
    return d.toISOString().slice(0, 10);
  };
  const history = {
    // Four quarters adding up to the year, so the 12-month EPS path is the one used
    incomeQuarterly: [quarter(qEnd(9)), quarter(qEnd(6)), quarter(qEnd(3)), quarter(qEnd(0))],
    incomeAnnual: [{ period: c.fiscalYearEnd, endDate: c.fiscalYearEnd, netIncome: c.netIncome }],
    balanceAnnual: [
      { period: c.priorYearEnd, endDate: c.priorYearEnd, shareholderEquity: c.priorEquity },
      { period: c.fiscalYearEnd, endDate: c.fiscalYearEnd, shareholderEquity: c.equity, sharesOutstanding: shares },
    ],
    balanceQuarterly: [],
    cashFlowAnnual: [],
    cashFlowQuarterly: [],
  } as unknown as FinancialHistory;
  const price = 1000;
  const yahoo = { eps: null, peRatio: null, pbRatio: null } as unknown as FinancialMetrics;
  const completed = completeFinancials(yahoo, history, { sharesOutstanding: shares, currentPrice: price });
  const own = withOwnRatios({
    financials: completed, yahoo, history,
    balanceSheet: { shareholderEquity: c.equity, totalDebt: 0, totalCurrentAssets: 0, totalCurrentLiabilities: 0 },
    quote: { currentPrice: price, sharesOutstanding: shares },
    epsBasis: completed.epsBasis ?? 'yahoo',
  });
  return { f: own.financials, price, completed };
}

const within = (actual: number, expected: number, tolerance: number) =>
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tolerance);

describe.each(HAND_CHECKED)('$name ($ticker, $accounting) against its own results', (c) => {
  const { f, price, completed } = run(c);

  it('ROE = net income ÷ average equity, as printed', () => {
    expect(f.roe).not.toBeNull();
    // Printed with one decimal: within its rounding (±0.05 pt) plus 1%
    expect(Math.abs(f.roe! - c.printed.roePct)).toBeLessThanOrEqual(0.05 + c.printed.roePct * 0.01);
  });

  it('book value per share = equity ÷ year-end shares, as printed (within 1%)', () => {
    within(price / f.pbRatio!, c.printed.bps, 0.01);
  });

  it("EPS = net income ÷ today's shares; the company divides by the year's average", () => {
    expect(completed.epsBasis).toBe('ttm');
    within(f.eps!, c.netIncome / yearEndShares(c), 1e-9);
    // The printed figure, restated to our share count, matches within 1%
    within(f.eps!, (c.printed.eps * c.averageShares) / yearEndShares(c), 0.01);
    // and the printed figure itself is reproduced from the average shares
    within(c.netIncome / c.averageShares, c.printed.eps, 0.001);
  });
});
