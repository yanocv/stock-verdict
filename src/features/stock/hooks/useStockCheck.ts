import { useState } from 'react';
import { usePositionSize } from '@/features/portfolio/hooks/usePositionSize';
import type { SearchPick } from '@/utils/search';
import { useStock } from './useStock';

/**
 * The stock checked on Home: the last search, else the page's ?ticker= (header
 * search on other pages, screener links). A new ?ticker= wins over the last
 * search. Also asks for "your size" on a BUY (5c step 2; local only).
 */
export function useStockCheck(urlTicker: string) {
  const [pick, setPick] = useState<SearchPick | null>(null);
  const [lastUrlTicker, setLastUrlTicker] = useState(urlTicker);
  if (urlTicker !== lastUrlTicker) {
    setLastUrlTicker(urlTicker);
    setPick(null);
  }
  const ticker = pick?.ticker || urlTicker;

  const stock = useStock(ticker, ticker !== '');
  const { data } = stock;
  const sizeFor = data?.verdict.recommendation === 'BUY'
    ? { ticker: data.overview.ticker, price: data.overview.currentPrice, currency: data.overview.currency, falling: data.verdict.fallingKnife === true }
    : null;
  const { data: positionSize } = usePositionSize(sizeFor);

  return { ticker, pick, setPick, stock, positionSize: positionSize ?? null };
}
