import { fetchPriceHistory } from '@/lib/services/financialHistoryService';
import { SWING_DAYS, type DatedClose } from './risk';

/**
 * Dated daily closes of the past year for the portfolio page (CALCULATIONS
 * §11): the price swings and correlation, and the weekly stop on finished
 * weeks; null when Yahoo had none.
 */
export async function yearCloses(ticker: string): Promise<DatedClose[] | null> {
  const bars = await fetchPriceHistory(ticker);
  return bars.length > 0 ? bars.slice(-(SWING_DAYS + 1)).map((b) => ({ date: b.date, close: b.close })) : null;
}

/** Closes fetched once per ticker for one request, so the check and the page share them */
export function closesOnce(
  fetch: (ticker: string) => Promise<DatedClose[] | null> = yearCloses
): (ticker: string) => Promise<DatedClose[] | null> {
  const seen = new Map<string, Promise<DatedClose[] | null>>();
  return (ticker) => {
    const known = seen.get(ticker);
    if (known) {return known;}
    const next = fetch(ticker).catch(() => null);
    seen.set(ticker, next);
    return next;
  };
}
