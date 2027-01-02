'use client';

import { useRef } from 'react';
import { Loader2, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { SearchError, SearchSuggestions } from '@/components/common/SearchSuggestions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStockSearch } from '@/hooks/useStockSearch';
import { cn } from '@/lib/utils';
import { companyName } from '@/utils/companyName';
import type { SearchPick } from '@/utils/search';
import { MOBILE_TRY_COUNT, SEARCH_INPUT_ID, TRY_TICKERS } from '../constants';

interface StockSearchBarProps {
  onSearch: (pick: SearchPick) => void;
  /** A check is running: the button shows "Checking…" with a spinner and is disabled */
  isLoading?: boolean;
}

/**
 * Home search (Figma 01 Home · wide: Default, Typing with suggestions, Invalid
 * input, Checking). Ticker or company name; suggestions while typing (the same
 * box as the header's, `useStockSearch`); "Try" chips below.
 */
export function StockSearchBar({ onSearch, isLoading = false }: StockSearchBarProps) {
  const t = useTranslations('common');
  const locale = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const search = useStockSearch({ onPick: onSearch, containerRef });

  return (
    <div className="flex w-full max-w-[700px] flex-col gap-3 md:gap-4">
      <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3">
        <div ref={containerRef} className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] sm:left-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
            <Input
              {...search.inputProps}
              id={SEARCH_INPUT_ID}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              // Phones: 14 px and less padding, so the whole placeholder fits at 390 px; room for the spinner only while it shows
              className={cn('h-[52px] pl-10 text-body sm:pl-11 sm:text-base', search.isFetching ? 'pr-10' : 'pr-3 sm:pr-10')}
            />
            {search.isFetching && (
              <Loader2 className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-subtle-foreground" aria-hidden />
            )}
            <SearchSuggestions menu={search.menu} />
          </div>

          {search.error && <SearchError error={search.error} />}
        </div>

        <Button size="lg" loading={isLoading} onClick={search.submit} className="h-[52px] w-full sm:w-auto">
          {isLoading ? t('searchChecking') : t('searchCheck')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-note text-subtle-foreground">{t('searchTry')}</span>
        {TRY_TICKERS.map(({ ticker, label, name }, i) => (
          <Button
            key={ticker}
            variant="chip"
            size="chip"
            className={i >= MOBILE_TRY_COUNT ? 'hidden md:inline-flex' : undefined}
            disabled={isLoading}
            onClick={() => search.choose(label, { ticker, name })}
          >
            {label}
            <span className="hidden md:inline">{companyName(ticker, name, locale)}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
