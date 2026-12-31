'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import { stockHref } from '@/constants/routes';
import { useHeaderStore } from '@/state/headerStore';
import { MarketsCard } from '@/features/market/components/MarketsCard';
import { StockSearchBar } from '@/features/stock/components/StockSearchBar';
import { CheckingNote, StockErrorState } from '@/features/stock/components/StockStates';
import { useStockCheck } from '@/features/stock/hooks/useStockCheck';
import { companyName } from '@/utils/companyName';
import { displayTicker } from '@/utils/search';
import { StockCheckSkeleton } from '@/features/verdict/components/StockCheckSkeleton';
import { StockCheckView } from '@/features/verdict/components/StockCheckView';
import type { ScreenerResult } from '@/lib/screener/screenerRow';
import { normalizeTicker } from '@/lib/tickers';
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
 * then the latest scan and how a verdict is made. A search from the hero
 * checks under the search (#23 states) and, once the verdict is in, moves to
 * the stock check at /?ticker= so Back returns to Home. Opened as /?ticker=
 * (header search, screener links), the page is the stock check: skeleton
 * while loading, the centred error state if it fails.
 */
export function HomeView({ highlights, takenAt, urlTicker = '' }: HomeViewProps & { urlTicker?: string }) {
  const router = useRouter();
  const locale = useLocale();
  const { ticker, pick, setPick, stock, positionSize } = useStockCheck(urlTicker);
  const { data, isLoading, error, refetch } = stock;
  const result = data && !isLoading ? data : null;
  // The stock being checked, named as the page's language names it (トヨタ自動車 in Japanese, CALCULATIONS §7.6)
  const name = companyName(normalizeTicker(ticker), pick?.name ?? displayTicker(ticker), locale);
  const retry = () => void refetch();

  // The stock check has no hero search, so the header shows its own
  const stockCheck = urlTicker !== '';
  useEffect(() => {
    useHeaderStore.setState({ stockCheck });
    return () => useHeaderStore.setState({ stockCheck: false });
  }, [stockCheck]);

  // Hero search done: give the stock check its own URL (the query is cached, so nothing reloads)
  useEffect(() => {
    if (pick && result) {
      router.push(stockHref(normalizeTicker(pick.ticker)));
    }
  }, [pick, result, router]);

  if (result) {
    return <StockCheckView data={result} positionSize={positionSize} onRetry={retry} />;
  }
  if (urlTicker && !pick) {
    if (error && !isLoading) {
      return <StockErrorState align="center" kind={error.kind} query={name} onRetry={retry} />;
    }
    return <StockCheckSkeleton note={<CheckingNote name={name} />} />;
  }

  return (
    <div className="flex w-full flex-col gap-10 md:gap-14">
      {/* Top-aligned: a note or error under the search grows the hero downwards without moving the markets card */}
      <div className="flex flex-col gap-8 xl:flex-row xl:items-start xl:gap-12">
        <HomeHero className="flex-1">
          <StockSearchBar onSearch={setPick} isLoading={isLoading} />
          {isLoading && <CheckingNote name={name} />}
          {error && !isLoading && <StockErrorState kind={error.kind} query={name} onRetry={retry} />}
        </HomeHero>
        <MarketsCard className="w-full shrink-0 xl:w-[560px]" />
      </div>
      <ScanHighlights rows={highlights} takenAt={takenAt} />
      <VerdictSteps />
    </div>
  );
}

/** Home opened as /?ticker=XXXX (header search on other pages, screener links); needs a Suspense boundary above it */
export function HomeViewWithUrl(props: HomeViewProps) {
  const urlTicker = normalizeTicker(useSearchParams().get('ticker') ?? '');
  return <HomeView {...props} urlTicker={urlTicker} />;
}
