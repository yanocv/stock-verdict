import type { IndexTrend } from '@/types/macro';

/** Index level or exchange rate: FX to 2–4 decimals, indices over 1,000 without decimals */
export function formatIndexPrice(price: number, symbol: string): string {
  if (symbol.includes('=X')) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  const decimals = price > 1000 ? 0 : 2;
  return price.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * Values for the "Nikkei 225 is above its 200-day average and 4% off its high"
 * line under the market condition; `offHigh` is rounded to a whole percent.
 */
export function nikkeiTrendValues(trend: IndexTrend): { side: 'above' | 'below'; offHigh: number } {
  return {
    side: trend.vsSma200Pct >= 0 ? 'above' : 'below',
    offHigh: Math.round(trend.drawdownPct),
  };
}
