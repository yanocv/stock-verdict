import { lastClose, type Market } from './marketClose';

/** Daily closes shown in a Home sparkline (about three months of sessions) */
export const SPARK_SESSIONS = 60;

export interface IndexSeries {
  /** The last finished close */
  close: number;
  /** % change of that close against the close before it */
  changePct: number;
  /** The last SPARK_SESSIONS finished closes, oldest first */
  spark: number[];
}

/** A daily bar as Yahoo's chart endpoint gives it: `date` is the session's start */
export interface ChartBar {
  date: Date | string;
  close: number | null | undefined;
}

/**
 * An index on Home at the last close, the same cut-off as the verdict
 * (CALCULATIONS §1.1): a bar whose session started after the last close is
 * still open and is dropped. Null with fewer than two finished closes.
 */
export function indexSeries(bars: readonly ChartBar[], market: Market, now: Date = new Date()): IndexSeries | null {
  const closed = lastClose(market, now).getTime();
  const closes = bars
    .filter((b) => new Date(b.date).getTime() <= closed)
    .map((b) => b.close)
    .filter((c): c is number => typeof c === 'number' && Number.isFinite(c) && c > 0);
  const close = closes.at(-1);
  const previous = closes.at(-2);
  if (close === undefined || previous === undefined) {
    return null;
  }
  return {
    close,
    changePct: (close / previous - 1) * 100,
    spark: closes.slice(-SPARK_SESSIONS),
  };
}
