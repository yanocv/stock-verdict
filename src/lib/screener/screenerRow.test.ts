import { describe, it, expect } from 'vitest';
import { failedRow, screenerRow } from './screenerRow';
import type { StockAnalysis } from '@/lib/analysis/analyzeStock';

const analysis = (fairValue: number | null) =>
  ({
    overview: { name: 'TOYOTA MOTOR CORP', sector: 'Consumer Cyclical', currentPrice: 3373, currency: 'JPY' },
    verdict: { recommendation: 'WAIT', scores: { overall: 6.2 }, fairValue, dataWarnings: [{ code: 'too-good' }] },
  }) as unknown as StockAnalysis;

describe('screenerRow', () => {
  it('builds the row with upside rounded to a whole percent', () => {
    expect(screenerRow('7203.T', 'Toyota', 'Autos', analysis(5425))).toEqual({
      ticker: '7203.T', name: 'TOYOTA MOTOR CORP', sector: 'Consumer Cyclical', recommendation: 'WAIT', score: 6.2,
      currentPrice: 3373, currency: 'JPY', fairValue: 5425, upside: 61, dataWarnings: 1,
    });
  });

  it('has no upside without a fair value', () => {
    expect(screenerRow('7203.T', 'Toyota', 'Autos', analysis(null)).upside).toBeNull();
  });

  it('marks a failed fetch', () => {
    expect(failedRow({ ticker: '9999.T', name: 'X', sector: 'Y' })).toMatchObject({ ticker: '9999.T', error: 'Failed to fetch data', score: 0 });
  });
});
