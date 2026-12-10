import { yf } from './yahooFinance';

/** Yahoo symbol for yen per US dollar */
export const USD_JPY = 'JPY=X';

export interface LivePrice {
  price: number;
  currency: string | null;
}

/**
 * Latest price per ticker from Yahoo's quote endpoint (unofficial; delayed
 * during market hours). Tickers that fail or have no price are left out.
 */
export async function fetchPrices(tickers: readonly string[]): Promise<Record<string, LivePrice>> {
  const out: Record<string, LivePrice> = {};
  await Promise.all(
    [...new Set(tickers)].map(async (t) => {
      try {
        const q = (await yf.quote(t)) as unknown as { regularMarketPrice?: number; currency?: string } | undefined;
        const price = q?.regularMarketPrice;
        if (typeof price === 'number' && price > 0) {
          out[t] = { price, currency: q?.currency ?? null };
        }
      } catch (err) {
        console.error(`[quote] ${t} failed:`, err);
      }
    })
  );
  return out;
}
