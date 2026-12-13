import { describe, it, expect } from 'vitest';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { highlightReason, scanHighlights } from './utils';

const row = (ticker: string, recommendation: ScreenerResult['recommendation'], score: number, extra: Partial<ScreenerResult> = {}): ScreenerResult => ({
  ticker, name: ticker, sector: 'Industrials', recommendation, score,
  currentPrice: 1000, currency: 'JPY', fairValue: null, upside: null, dataWarnings: 0, ...extra,
});

describe('scanHighlights', () => {
  it('takes the two best BUYs, the best WAIT and the worst AVOID', () => {
    const rows = [
      row('B1', 'BUY', 7.1), row('B2', 'BUY', 7.8), row('B3', 'BUY', 6.9),
      row('W1', 'WAIT', 5.5), row('W2', 'WAIT', 6.2),
      row('A1', 'AVOID', 3.1), row('A2', 'AVOID', 2.4),
    ];
    expect(scanHighlights(rows).map((r) => r.ticker)).toEqual(['B2', 'B1', 'W2', 'A2']);
  });

  it('fills a missing verdict with the best rows left', () => {
    const rows = [row('W1', 'WAIT', 6), row('W2', 'WAIT', 5.8), row('W3', 'WAIT', 5), row('A1', 'AVOID', 3), row('B1', 'BUY', 7)];
    expect(scanHighlights(rows).map((r) => r.ticker)).toEqual(['B1', 'W1', 'W2', 'A1']);
  });

  it('never shows rows whose data failed', () => {
    const rows = [row('X', 'AVOID', 0, { error: 'Failed to fetch data' }), row('A1', 'AVOID', 2)];
    expect(scanHighlights(rows).map((r) => r.ticker)).toEqual(['A1']);
  });

  it('is empty for an empty scan', () => {
    expect(scanHighlights([])).toEqual([]);
  });
});

describe('highlightReason', () => {
  it('names data warnings first', () => {
    expect(highlightReason({ dataWarnings: 2, upside: 30 })).toEqual({ key: 'homeScanWarnings', values: { count: 2 } });
  });

  it('says where the fair value sits against the price', () => {
    expect(highlightReason({ dataWarnings: 0, upside: 28 })).toEqual({ key: 'homeScanAbove', values: { pct: 28 } });
    expect(highlightReason({ dataWarnings: 0, upside: -12 })).toEqual({ key: 'homeScanBelow', values: { pct: 12 } });
    expect(highlightReason({ dataWarnings: 0, upside: 0 })).toEqual({ key: 'homeScanAbove', values: { pct: 0 } });
  });

  it('says when there is no fair value', () => {
    expect(highlightReason({ dataWarnings: 0, upside: null })).toEqual({ key: 'homeScanNoValue', values: {} });
  });
});
