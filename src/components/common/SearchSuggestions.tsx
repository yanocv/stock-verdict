'use client';

import { AlertTriangle, Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { SearchErrorState, SearchMenu } from '@/hooks/useStockSearch';
import { cn } from '@/lib/utils';
import { companyName } from '@/utils/companyName';
import { displayTicker } from '@/utils/search';

/**
 * The suggestions under a stock search box (Figma 01 Home · Typing with
 * suggestions): ticker, name and exchange; the row Enter opens is highlighted.
 * Placed under the box's `relative` wrapper by Home's search and the header's.
 */
export function SearchSuggestions({ menu }: { menu: SearchMenu }) {
  const t = useTranslations('common');
  const locale = useLocale();
  if (!menu.open) {
    return null;
  }
  return (
    <ul
      id={menu.id}
      role="listbox"
      aria-label={t('searchGroupStocks')}
      className="absolute top-full left-0 z-50 mt-1 flex max-h-80 w-full flex-col gap-0.5 overflow-y-auto rounded-lg border bg-card p-1.5 shadow-popover"
    >
      <li role="presentation" className="px-2.5 pt-2 pb-0.5 text-label text-subtle-foreground uppercase">
        {t('searchGroupStocks')}
      </li>
      {menu.suggestions.map((s, idx) => {
        const selected = idx === menu.activeIdx;
        return (
          <li
            key={s.ticker}
            id={`${menu.id}-${idx}`}
            role="option"
            aria-selected={selected}
            onMouseDown={(e) => {
              // Keep the focus in the box, so the press picks the row instead of closing the list
              e.preventDefault();
              menu.choose(idx);
            }}
            onMouseEnter={() => menu.hover(idx)}
            className={cn(
              'flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-body',
              selected ? 'bg-info font-semibold text-link' : 'hover:bg-hover',
            )}
          >
            <span className="min-w-0 flex-1 truncate">
              {displayTicker(s.ticker)} {companyName(s.ticker, s.name, locale)}
            </span>
            {s.exchange && <span className="shrink-0 text-caption font-normal text-subtle-foreground">{s.exchange}</span>}
            {selected && <Check className="size-4 shrink-0" aria-hidden />}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * "Symbols like $ aren't allowed" under a search box. `floating` lays it over
 * the page like the list (the header has no room under its box).
 */
export function SearchError({ error, floating = false }: { error: SearchErrorState; floating?: boolean }) {
  const t = useTranslations('common');
  return (
    <p
      id={error.id}
      className={cn(
        'flex items-start gap-1 text-caption text-down',
        floating && 'absolute top-full left-0 z-50 mt-1 w-full rounded-lg border bg-card px-2.5 py-2 shadow-popover',
      )}
    >
      <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
      {t('searchInvalid', { symbol: error.char })}
    </p>
  );
}
