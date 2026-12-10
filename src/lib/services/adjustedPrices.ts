import type { Bar } from '@/lib/track/evaluate';
import { lastClose, marketOf } from '@/lib/portfolio/marketClose';
import { yf } from './yahooFinance';

/**
 * Daily dividend- and split-adjusted closes from Yahoo's chart endpoint
 * (unofficial), for the track record (CALCULATIONS §12). Only finished days:
 * a bar for a session that hasn't closed yet is dropped. Empty on failure.
 */
export async function fetchAdjustedCloses(ticker: string, from: Date, now: Date = new Date()): Promise<Bar[]> {
  try {
    const r = (await yf.chart(ticker, { period1: from, interval: '1d' })) as unknown as {
      quotes: { date: Date | string; close: number | null; adjclose?: number | null }[];
    };
    const closed = lastClose(marketOf(ticker), now).getTime();
    return r.quotes
      .filter((q) => (q.adjclose ?? q.close) != null && new Date(q.date).getTime() <= closed)
      .map((q) => ({ date: new Date(q.date).toISOString().slice(0, 10), close: (q.adjclose ?? q.close)! }));
  } catch (err) {
    console.error(`[adjustedPrices] ${ticker} failed:`, err);
    return [];
  }
}
