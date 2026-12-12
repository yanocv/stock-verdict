import { describe, it, expect } from 'vitest';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { countByVerdict, sortResults } from './utils';

const row = (ticker: string, recommendation: ScreenerResult['recommendation'], score: number, error?: string) =>
  ({ ticker, recommendation, score, error }) as ScreenerResult;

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
