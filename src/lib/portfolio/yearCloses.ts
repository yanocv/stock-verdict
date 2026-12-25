import { fetchPriceHistory } from '@/lib/services/financialHistoryService';
import { SWING_DAYS, type DatedClose } from './risk';

/** Dated daily closes for the price swings and correlation on the portfolio page (CALCULATIONS §11.1); null when Yahoo had none. */
export async function yearCloses(ticker: string): Promise<DatedClose[] | null> {
  const bars = await fetchPriceHistory(ticker);
  return bars.length > 0 ? bars.slice(-(SWING_DAYS + 1)).map((b) => ({ date: b.date, close: b.close })) : null;
}
