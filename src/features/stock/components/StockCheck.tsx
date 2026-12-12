'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MarketDashboard } from '@/features/market/components/MarketDashboard';
import { usePositionSize } from '@/features/portfolio/hooks/usePositionSize';
import { VerdictResultPanel } from '@/features/verdict/components/VerdictResultPanel';
import { useStock } from '../hooks/useStock';
import { displayTicker, type SearchPick } from '../utils';
import { HomeShortcuts } from './HomeShortcuts';
import { StockSearchBar } from './StockSearchBar';
import { CheckingNote, StockError } from './StockStates';

/**
 * Home below the title: search, then markets and shortcuts. While checking, the
 * markets stay; once the verdict arrives it takes their place (Stock check has
 * no own URL yet, 04 Screen Transitions). Opened as /?ticker=XXXX from the
 * header search or the screener: that stock, until the user searches another.
 * Needs a Suspense boundary above it (useSearchParams).
 */
export function StockCheck() {
  const urlTicker = useSearchParams().get('ticker')?.toUpperCase() ?? '';
  const [pick, setPick] = useState<SearchPick | null>(null);
  // A new ?ticker= (header search, screener link) wins over the last search on this page
  const [lastUrlTicker, setLastUrlTicker] = useState(urlTicker);
  if (urlTicker !== lastUrlTicker) {
    setLastUrlTicker(urlTicker);
    setPick(null);
  }
  const ticker = pick?.ticker || urlTicker;
  const submitted = ticker !== '';

  const { data, isLoading, isError, error } = useStock(ticker, submitted);
  // "Your size" on a BUY, from the user's portfolio (5c step 2; local only)
  const sizeFor = data?.verdict.recommendation === 'BUY'
    ? { ticker: data.overview.ticker, price: data.overview.currentPrice, currency: data.overview.currency, falling: data.verdict.fallingKnife === true }
    : null;
  const { data: positionSize } = usePositionSize(sizeFor);

  return (
    <>
      <StockSearchBar onSearch={setPick} isLoading={isLoading} />
      {isLoading && <CheckingNote name={pick?.name ?? displayTicker(ticker)} />}
      {isError && !isLoading && <StockError message={error?.message} />}
      {data && !isLoading ? (
        <VerdictResultPanel data={data} positionSize={positionSize ?? null} />
      ) : (
        <>
          <div className="w-full pt-4 md:pt-7">
            <MarketDashboard />
          </div>
          <HomeShortcuts />
        </>
      )}
    </>
  );
}
