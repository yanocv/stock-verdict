'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { stockHref } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { normalizeTicker } from '@/lib/tickers';

/** Search box in the header (and How it works' menu): Enter runs the check for that ticker */
export function HeaderSearch({ className, autoFocus, onDone, placeholder }: {
  className?: string;
  autoFocus?: boolean;
  onDone?: () => void;
  /** Overrides the header's placeholder, e.g. a ticker in a narrow box */
  placeholder?: string;
}) {
  const t = useTranslations('common');
  const router = useRouter();
  const [query, setQuery] = useState('');

  return (
    <form
      role="search"
      className={cn('relative', className)}
      onSubmit={(e) => {
        e.preventDefault();
        const ticker = normalizeTicker(query);
        if (!ticker) {
          return;
        }
        router.push(stockHref(ticker));
        setQuery('');
        onDone?.();
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder ?? t('headerSearchPlaceholder')}
        aria-label={t('navSearch')}
        className="pl-9"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
      />
    </form>
  );
}
