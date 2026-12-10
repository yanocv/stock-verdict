import { describe, expect, it } from 'vitest';
import type { EdinetFigures, EdinetYear } from './xbrlCsv';
import type { SavedFiling } from './apply';
import { durabilityOf, filingYears, yearsBefore } from './durability';

const year = (yearsBack: number, netIncome: number | null, over: Partial<EdinetYear> = {}): EdinetYear => ({
  yearsBack, revenue: 1000, netIncome, equity: 500, operatingCashFlow: 100, roe: 0.1, ...over,
});

function filing(history: EdinetYear[], over: Partial<EdinetFigures> = {}): SavedFiling {
  return {
    docId: 'S100TEST',
    periodEnd: '2026-03-31',
    figures: {
      standard: 'JGAAP', consolidated: true, currency: 'JPY', revenue: 1000, netIncome: 50, equity: 500,
      operatingCashFlow: 100, capex: 10, sharesOutstanding: 100, eps: 0.5, sources: {}, history, ...over,
    },
  };
}

describe('yearsBefore', () => {
  it('moves the fiscal year end back by whole years', () => {
    expect(yearsBefore('2026-03-31', 4)).toBe('2022-03-31');
    expect(yearsBefore('2024-02-29', 1)).toBe('2023-02-28');
    expect(yearsBefore('2025-02-28', 1)).toBe('2024-02-28');
  });
});

describe('durabilityOf (CALCULATIONS §2.3.2)', () => {
  it('Haseko: five profitable years pass; one year of negative operating cash flow is shown, not judged', () => {
    const d = durabilityOf(filing([year(0, 54.8, { roe: 0.1 }), year(1, 34.5, { roe: 0.066 }), year(2, 56, { roe: 0.116 }), year(3, 59.3, { roe: 0.136, operatingCashFlow: -51.9 }), year(4, 54.5, { roe: 0.134 })]))!;
    expect(d).toMatchObject({ judgedYears: 5, lossYears: 0, negativeCashFlowYears: 1, medianRoe: 0.116, passes: true });
    expect(d.years.map((y) => y.periodEnd)).toEqual(['2026-03-31', '2025-03-31', '2024-03-31', '2023-03-31', '2022-03-31']);
  });

  it('one loss year passes; two fail', () => {
    expect(durabilityOf(filing([year(0, -565), year(1, 85), year(2, 124), year(3, 45), year(4, 140)]))?.passes).toBe(true);
    expect(durabilityOf(filing([year(0, -565), year(1, 85), year(2, -10), year(3, 45), year(4, 140)]))).toMatchObject({ lossYears: 2, passes: false });
  });

  it('not judged with fewer than 4 years, a parent-only or non-yen report, or figures saved before the table was read', () => {
    expect(durabilityOf(filing([year(0, -1), year(1, -1), year(2, 5)]))).toBeNull();
    expect(durabilityOf(filing([year(0, 1), year(1, 1), year(2, 1), year(3, 1)], { consolidated: false }))).toBeNull();
    expect(durabilityOf(filing([year(0, 1), year(1, 1), year(2, 1), year(3, 1)], { currency: 'USD' }))).toBeNull();
    expect(durabilityOf(filing([], { history: undefined }))).toBeNull();
    expect(durabilityOf(null)).toBeNull();
    expect(filingYears(null)).toEqual([]);
  });
});
