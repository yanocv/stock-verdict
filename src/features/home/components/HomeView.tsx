'use client';

import { useSearchParams } from 'next/navigation';
import { MarketsCard } from '@/features/market/components/MarketsCard';
import { StockSearchBar } from '@/features/stock/components/StockSearchBar';
import { CheckingNote, StockErrorState } from '@/features/stock/components/StockStates';
import { useStockCheck } from '@/features/stock/hooks/useStockCheck';
import { displayTicker } from '@/features/stock/utils';
import { VerdictResultPanel } from '@/features/verdict/components/VerdictResultPanel';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { HomeHero } from './HomeHero';
import { ScanHighlights } from './ScanHighlights';
import { VerdictSteps } from './VerdictSteps';

export interface HomeViewProps {
  /** Cards from the saved Nikkei 225 scan (empty without one) */
  highlights: ScreenerResult[];
  /** When the saved scan was taken (ISO), null without one */
  takenAt: string | null;
}

/**
 * Home (Figma 01, Home · wide): the hero with the search beside the markets,
 * then the latest scan and how a verdict is made. Once a verdict arrives it
 * takes the place of everything under the search (Stock check has no own URL
 * yet, 04 Screen Transitions); while checking, the page stays as it is.
 */
export function HomeView({ highlights, takenAt, urlTicker = '' }: HomeViewProps & { urlTicker?: string }) {
  const { ticker, pick, setPick, stock, positionSize } = useStockCheck(urlTicker);
  const { data, isLoading, error, refetch } = stock;
  const result = data && !isLoading ? data : null;

  return (
    <div className="flex w-full flex-col gap-10 md:gap-14">
      {/* Top-aligned: a note or error under the search grows the hero downwards without moving the markets card */}
      <div className="flex flex-col gap-8 xl:flex-row xl:items-start xl:gap-12">
        <HomeHero className="flex-1">
          <StockSearchBar onSearch={setPick} isLoading={isLoading} />
          {isLoading && <CheckingNote name={pick?.name ?? displayTicker(ticker)} />}
          {error && !isLoading && (
            <StockErrorState kind={error.kind} query={pick?.name ?? displayTicker(ticker)} onRetry={() => void refetch()} />
          )}
        </HomeHero>
        {!result && <MarketsCard className="w-full shrink-0 xl:w-[560px]" />}
      </div>
      {result ? (
        <VerdictResultPanel data={result} positionSize={positionSize} />
      ) : (
        <>
          <ScanHighlights rows={highlights} takenAt={takenAt} />
          <VerdictSteps />
        </>
      )}
    </div>
  );
}

/** Home opened as /?ticker=XXXX (header search on other pages, screener links); needs a Suspense boundary above it */
export function HomeViewWithUrl(props: HomeViewProps) {
  const urlTicker = useSearchParams().get('ticker')?.toUpperCase() ?? '';
  return <HomeView {...props} urlTicker={urlTicker} />;
}
