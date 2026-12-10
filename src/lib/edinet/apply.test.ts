import { describe, expect, it } from 'vitest';
import type { FinancialHistory } from '@/types';
import type { EdinetFigures } from './xbrlCsv';
import { applyFiling, type SavedFiling } from './apply';

const bn = 1e9;

function figures(over: Partial<EdinetFigures> = {}): EdinetFigures {
  return {
    standard: 'IFRS', consolidated: true, currency: 'JPY',
    revenue: 199 * bn, netIncome: 79 * bn, equity: 345 * bn, operatingCashFlow: 100 * bn,
    capex: 20 * bn, sharesOutstanding: 1_031_785_336, eps: 76.81, sources: {},
    ...over,
  };
}

/** Shaped like JPX: Yahoo's year to March 2026 carries ¥61bn, and its Jan–Mar quarter is the year minus nine months */
function history(): FinancialHistory {
  return {
    incomeAnnual: [
      { period: '2025', endDate: '2025-03-31T00:00:00.000Z', revenue: 164 * bn, netIncome: 61 * bn },
      { period: '2026', endDate: '2026-03-31T00:00:00.000Z', revenue: 164 * bn, netIncome: 61 * bn, eps: 59.2, epsDiluted: 59.2 },
    ],
    incomeQuarterly: [
      { period: 'Q4 2025', endDate: '2025-12-31T00:00:00.000Z', netIncome: 20 * bn },
      { period: 'Q1 2026', endDate: '2026-03-31T00:00:00.000Z', netIncome: 6 * bn },
      { period: 'Q2 2026', endDate: '2026-06-30T00:00:00.000Z', netIncome: 17 * bn },
    ],
    balanceAnnual: [{ period: '2026', endDate: '2026-03-31T00:00:00.000Z', shareholderEquity: 345 * bn }],
    balanceQuarterly: [
      { period: 'Q1 2026', endDate: '2026-03-31T00:00:00.000Z', shareholderEquity: 345 * bn },
      { period: 'Q2 2026', endDate: '2026-06-30T00:00:00.000Z', shareholderEquity: 321 * bn },
    ],
    cashFlowAnnual: [
      { period: '2026', endDate: '2026-03-31T00:00:00.000Z', operatingCashFlow: 100 * bn, capitalExpenditures: -20 * bn, freeCashFlow: 80 * bn },
    ],
    cashFlowQuarterly: [],
  };
}

const filing = (over: Partial<EdinetFigures> = {}): SavedFiling => ({ docId: 'S100TEST', periodEnd: '2026-03-31', figures: figures(over) });

describe('applyFiling', () => {
  it('replaces a wrong net income and moves the last quarter by the same amount when the equity agrees', () => {
    const { history: h, corrections } = applyFiling(history(), filing());
    const year = h.incomeAnnual.find((p) => p.endDate.startsWith('2026-03'))!;
    expect(year.netIncome).toBe(79 * bn);
    expect(year.eps).toBe(76.81);
    expect(year.epsDiluted).toBe(76.81);
    expect(h.incomeQuarterly.find((p) => p.endDate.startsWith('2026-03'))!.netIncome).toBe(24 * bn);
    // Other years and quarters are untouched
    expect(h.incomeAnnual[0]!.netIncome).toBe(61 * bn);
    expect(h.incomeQuarterly.find((p) => p.endDate.startsWith('2026-06'))!.netIncome).toBe(17 * bn);
    expect(corrections).toEqual([
      { field: 'netIncome', source: 'EDINET', periodEnd: '2026-03-31', yahoo: 61 * bn, filing: 79 * bn, quarterAdjusted: true },
    ]);
  });

  it('leaves the quarters alone when the equity also differs (another accounting standard, e.g. MS&AD moving to IFRS)', () => {
    const { history: h, corrections } = applyFiling(history(), filing({ equity: 420 * bn }));
    expect(h.incomeQuarterly.find((p) => p.endDate.startsWith('2026-03'))!.netIncome).toBe(6 * bn);
    expect(h.incomeAnnual.find((p) => p.endDate.startsWith('2026-03'))!.netIncome).toBe(79 * bn);
    expect(corrections.map((c) => [c.field, c.quarterAdjusted])).toEqual([
      ['netIncome', false],
      ['equity', false],
    ]);
  });

  it('replaces wrong equity on the annual row and on the quarterly row for the same date (Nidec: Yahoo ¥19bn, filing ¥794bn)', () => {
    const h0 = history();
    h0.balanceAnnual[0]!.shareholderEquity = 19 * bn;
    h0.balanceQuarterly[0]!.shareholderEquity = 19 * bn;
    const { history: h } = applyFiling(h0, filing({ equity: 794 * bn, netIncome: 61 * bn }));
    expect(h.balanceAnnual[0]!.shareholderEquity).toBe(794 * bn);
    expect(h.balanceQuarterly[0]!.shareholderEquity).toBe(794 * bn);
    expect(h.balanceQuarterly[1]!.shareholderEquity).toBe(321 * bn);
  });

  it('replaces operating cash flow and recomputes free cash flow with Yahoo’s capex', () => {
    const { history: h, corrections } = applyFiling(history(), filing({ netIncome: 61 * bn, operatingCashFlow: 120 * bn }));
    expect(h.cashFlowAnnual[0]!.operatingCashFlow).toBe(120 * bn);
    expect(h.cashFlowAnnual[0]!.freeCashFlow).toBe(100 * bn);
    expect(corrections.map((c) => c.field)).toEqual(['operatingCashFlow']);
  });

  it('fills a figure Yahoo is missing on an existing row', () => {
    const h0 = history();
    h0.cashFlowAnnual[0]!.operatingCashFlow = null;
    const { corrections } = applyFiling(h0, filing({ netIncome: 61 * bn }));
    expect(corrections).toEqual([
      { field: 'operatingCashFlow', source: 'EDINET', periodEnd: '2026-03-31', yahoo: null, filing: 100 * bn, quarterAdjusted: false },
    ]);
  });

  it('never touches revenue, capex or shares, and keeps figures within 1%', () => {
    const { history: h, corrections } = applyFiling(
      history(),
      filing({ revenue: 999 * bn, capex: 99 * bn, sharesOutstanding: 1, netIncome: 61.3 * bn })
    );
    expect(corrections).toEqual([]);
    expect(h).toEqual(history());
  });

  it('does nothing without a filing, for a parent-only filing (Archion), another currency or no matching year', () => {
    expect(applyFiling(history(), null).corrections).toEqual([]);
    expect(applyFiling(history(), filing({ consolidated: false })).corrections).toEqual([]);
    expect(applyFiling(history(), filing({ currency: 'USD' })).corrections).toEqual([]);
    expect(applyFiling(history(), { ...filing(), periodEnd: '2024-03-31' }).corrections).toEqual([]);
  });
});

describe('applyFiling in other currencies (SEC 10-K, CALCULATIONS §2.4)', () => {
  it('uses a USD filing for USD statements and names the source', () => {
    const usd = { ...filing({ currency: 'USD' }), source: 'SEC' as const };
    expect(applyFiling(history(), usd).corrections).toEqual([]); // statements in yen
    expect(applyFiling(history(), usd, 'USD').corrections.map((c) => [c.field, c.source])).toEqual([['netIncome', 'SEC']]);
  });
});
