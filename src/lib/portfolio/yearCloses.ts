import { fetchPriceHistory } from '@/lib/services/financialHistoryService';
import { SWING_DAYS } from './risk';

/** Daily closes for the price swings on the portfolio page (CALCULATIONS §11.1); null when Yahoo had none. */
export async function yearCloses(ticker: string): Promise<number[] | null> {
  const bars = await fetchPriceHistory(ticker);
  return bars.length > 0 ? bars.slice(-(SWING_DAYS + 1)).map((b) => b.close) : null;
}
