import type { TechnicalIndicators } from '@/types/technicals';

/**
 * Price trend from the moving averages (5c step 3, CALCULATIONS §6.4):
 * 'down' = price under both its 50- and 200-day averages, 'up' = over both,
 * 'mixed' otherwise; null without enough price history.
 */
export type Trend = 'up' | 'down' | 'mixed';

export function trendOf(ti: Pick<TechnicalIndicators, 'trendVsSma50' | 'trendVsSma200'> | null): Trend | null {
  if (!ti || ti.trendVsSma50 === null || ti.trendVsSma200 === null) {
    return null;
  }
  if (ti.trendVsSma50 === 'below' && ti.trendVsSma200 === 'below') {
    return 'down';
  }
  return ti.trendVsSma50 === 'above' && ti.trendVsSma200 === 'above' ? 'up' : 'mixed';
}

export const isFalling = (ti: Pick<TechnicalIndicators, 'trendVsSma50' | 'trendVsSma200'> | null): boolean => trendOf(ti) === 'down';
