'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { stockHref } from '@/constants/routes';
import { useStockSearch } from '@/hooks/useStockSearch';
import { cn } from '@/lib/utils';
import { SearchError, SearchSuggestions } from './SearchSuggestions';

/**
 * Search box in the header (and How it works' menu): the same suggestions and
 * the same choice as Home's search (`useStockSearch`, CALCULATIONS §1.3). The
 * chosen stock opens its check and the box empties.
 */
export function HeaderSearch({ className, autoFocus, onDone, placeholder }: {
  className?: string;
  autoFocus?: boolean;
  onDone?: () => void;
  /** Overrides the header's placeholder, e.g. a ticker in a narrow box */
  placeholder?: string;
}) {
  const t = useTranslations('common');
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const search = useStockSearch({
    onPick: (pick) => {
      router.push(stockHref(pick.ticker));
      onDone?.();
    },
    containerRef: formRef,
    clearOnPick: true,
  });

  return (
    <form
      ref={formRef}
      role="search"
      className={cn('relative', className)}
      onSubmit={(e) => {
        // Enter is handled by the box itself; this covers a submit from anywhere else
        e.preventDefault();
        search.submit();
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
      <Input
        {...search.inputProps}
        placeholder={placeholder ?? t('headerSearchPlaceholder')}
        aria-label={t('navSearch')}
        className={cn('pl-9', search.isFetching && 'pr-9')}
        autoFocus={autoFocus}
      />
      {search.isFetching && (
        <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-subtle-foreground" aria-hidden />
      )}
      <SearchSuggestions menu={search.menu} />
      {search.error && <SearchError error={search.error} floating />}
    </form>
  );
}
