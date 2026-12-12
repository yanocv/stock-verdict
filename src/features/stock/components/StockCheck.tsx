'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MarketDashboard } from '@/features/market/components/MarketDashboard';
import { usePositionSize } from '@/features/portfolio/hooks/usePositionSize';
import { VerdictResultPanel } from '@/features/verdict/components/VerdictResultPanel';
import { useStock } from '../hooks/useStock';
import { StockSearchBar } from './StockSearchBar';
import { AnalyzingState, SearchHint, StockError } from './StockStates';

/**
 * Search plus result. Opened from the screener as /?ticker=XXXX: that stock, until the user searches another.
 * Needs a Suspense boundary above it (useSearchParams).
 */
export function StockCheck() {
  const urlTicker = useSearchParams().get('ticker')?.toUpperCase() ?? '';
  const [searched, setSearched] = useState('');
  // A new ?ticker= (header search, screener link) wins over the last search on this page
  const [lastUrlTicker, setLastUrlTicker] = useState(urlTicker);
  if (urlTicker !== lastUrlTicker) {
    setLastUrlTicker(urlTicker);
    setSearched('');
  }
  const ticker = searched || urlTicker;
  const submitted = ticker !== '';

  const { data, isLoading, isError, error } = useStock(ticker, submitted);
  // "Your size" on a BUY, from the user's portfolio (5c step 2; local only)
  const sizeFor = data?.verdict.recommendation === 'BUY'
    ? { ticker: data.overview.ticker, price: data.overview.currentPrice, currency: data.overview.currency, falling: data.verdict.fallingKnife === true }
    : null;
  const { data: positionSize } = usePositionSize(sizeFor);

  return (
    <>
      <div className="w-full max-w-lg">
        <StockSearchBar onSearch={setSearched} isLoading={isLoading} />
      </div>
      {!submitted && <MarketDashboard />}
      {isLoading && <AnalyzingState ticker={ticker} />}
      {isError && !isLoading && <StockError message={error?.message} />}
      {data && !isLoading && <VerdictResultPanel data={data} positionSize={positionSize ?? null} />}
      {!submitted && !isLoading && <SearchHint />}
    </>
  );
}
