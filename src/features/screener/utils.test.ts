import { describe, it, expect } from 'vitest';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { countByVerdict, failedCount, filterResults, industryGroupOf, industryGroupsOf, isFiltered, NO_FILTER, pageOf, sortResults, upsideBar } from './utils';

const row = (ticker: string, recommendation: ScreenerResult['recommendation'], score: number, error?: string, sector = 'Industrials', name = ticker) =>
  ({ ticker, recommendation, score, error, sector, name }) as ScreenerResult;

describe('sortResults', () => {
  it('puts BUY first, then WAIT, then AVOID, by score, failed rows last', () => {
    const sorted = sortResults([
      row('A', 'WAIT', 6),
      row('B', 'BUY', 7.2),
      row('C', 'AVOID', 3, 'failed'),
      row('D', 'BUY', 8),
      row('E', 'AVOID', 2),
    ]);
    expect(sorted.map((r) => r.ticker)).toEqual(['D', 'B', 'A', 'E', 'C']);
  });
});

describe('countByVerdict', () => {
  it('counts each verdict and skips failed rows', () => {
    expect(countByVerdict([row('A', 'BUY', 8), row('B', 'WAIT', 5), row('C', 'AVOID', 3, 'x')])).toEqual({ BUY: 1, WAIT: 1, AVOID: 0 });
  });
});

describe('filterResults', () => {
  const rows = [
    row('7203.T', 'WAIT', 6, undefined, 'Consumer Cyclical', 'Toyota Motor'),
    row('4751.T', 'BUY', 7.2, undefined, 'Communication Services', 'CyberAgent'),
    row('9202.T', 'AVOID', 0, 'failed', 'Industrials', 'ANA Holdings'),
  ];

  it('keeps every row, failed ones too, without a filter', () => {
    expect(filterResults(rows, NO_FILTER)).toHaveLength(3);
  });

  it('filters by verdict and leaves failed rows out', () => {
    expect(filterResults(rows, { ...NO_FILTER, verdict: 'AVOID' })).toEqual([]);
    expect(filterResults(rows, { ...NO_FILTER, verdict: 'BUY' }).map((r) => r.ticker)).toEqual(['4751.T']);
  });

  it('finds a name or ticker in any case', () => {
    expect(filterResults(rows, { ...NO_FILTER, query: 'toyota' }).map((r) => r.ticker)).toEqual(['7203.T']);
    expect(filterResults(rows, { ...NO_FILTER, query: ' 4751 ' }).map((r) => r.ticker)).toEqual(['4751.T']);
  });

  it('without a known industry, groups and filters by Yahoo sector', () => {
    expect(filterResults(rows, { ...NO_FILTER, industry: 'sector:Industrials' }).map((r) => r.ticker)).toEqual(['9202.T']);
  });

  it('groups and filters by the short industry name when Yahoo gives the industry', () => {
    const withIndustry = [{ ...rows[0]!, industry: 'Auto Manufacturers' }, { ...rows[1]!, ticker: '7267.T', industry: 'Auto Parts' }, rows[2]!];
    expect(industryGroupOf(withIndustry[0]!)).toEqual({ key: 'autos', id: 'autos', sector: 'Consumer Cyclical' });
    expect(filterResults(withIndustry, { ...NO_FILTER, industry: 'autos' }).map((r) => r.ticker)).toEqual(['7203.T', '7267.T']);
    expect(industryGroupsOf(withIndustry).map((g) => g.key)).toEqual(['autos', 'sector:Industrials']);
  });

  it('knows when a filter is set', () => {
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(isFiltered({ ...NO_FILTER, query: '  ' })).toBe(false);
    expect(isFiltered({ ...NO_FILTER, industry: 'sector:Industrials' })).toBe(true);
  });

  it('lists each group once and counts failed rows', () => {
    expect(industryGroupsOf(rows).map((g) => g.key).sort()).toEqual(['sector:Communication Services', 'sector:Consumer Cyclical', 'sector:Industrials']);
    expect(failedCount(rows)).toBe(1);
  });
});

describe('upsideBar', () => {
  it('runs right from the centre for a gain and left for a loss', () => {
    expect(upsideBar(50)).toEqual({ left: 50, width: 25, up: true });
    expect(upsideBar(-50)).toEqual({ left: 25, width: 25, up: false });
  });

  it('is full past ±100%', () => {
    expect(upsideBar(250)).toEqual({ left: 50, width: 50, up: true });
    expect(upsideBar(-100)).toEqual({ left: 0, width: 50, up: false });
  });
});

describe('pageOf', () => {
  const rows = Array.from({ length: 60 }, (_, i) => i + 1);

  it('cuts the rows into pages and says which ones show', () => {
    expect(pageOf(rows, 2, 25)).toMatchObject({ page: 2, pages: 3, from: 26, to: 50 });
    expect(pageOf(rows, 3, 25).rows).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
  });

  it('keeps the page inside the range, and handles no rows', () => {
    expect(pageOf(rows, 9, 25).page).toBe(3);
    expect(pageOf([], 1, 25)).toMatchObject({ page: 1, pages: 1, from: 0, to: 0 });
  });
});
