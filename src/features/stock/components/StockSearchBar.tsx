'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Check, Loader2, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';
import { MOBILE_TRY_COUNT, SEARCH_DEBOUNCE_MS, SEARCH_INPUT_ID, SEARCH_MAX_LENGTH, TRY_TICKERS } from '../constants';
import { useSearchSuggestions } from '../hooks/useSearchSuggestions';
import { defaultPickIdx, displayTicker, invalidSearchChar, pickSearch, type SearchPick } from '../utils';

interface StockSearchBarProps {
  onSearch: (pick: SearchPick) => void;
  /** A check is running: the button shows "Checking…" with a spinner and is disabled */
  isLoading?: boolean;
}

/**
 * Home search (Figma 01 Home · wide: Default, Typing with suggestions, Invalid
 * input, Checking). Ticker or company name; suggestions while typing; "Try" chips below.
 */
export function StockSearchBar({ onSearch, isLoading = false }: StockSearchBarProps) {
  const t = useTranslations('common');
  const id = useId();
  const [query, setQuery] = useState('');
  // Open/closed, highlight and the error are UI state; the suggestions are server data (TanStack Query)
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [badChar, setBadChar] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const debouncedQuery = useDebounce(query, SEARCH_DEBOUNCE_MS);
  const { suggestions, isFetching } = useSearchSuggestions(badChar ? '' : debouncedQuery);
  const showMenu = open && suggestions.length > 0;
  // The row "Check" would open, so the highlight never lies: the chosen one, else the default one
  const targetIdx = activeIdx >= 0 ? activeIdx : defaultPickIdx(query, suggestions);

  // Close the menu on a click outside
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  function run(pick: SearchPick | null) {
    if (!pick) {
      return;
    }
    setOpen(false);
    setActiveIdx(-1);
    onSearch(pick);
  }

  function submit() {
    const bad = invalidSearchChar(query);
    if (bad) {
      setBadChar(bad);
      setOpen(false);
      return;
    }
    // A row the user moved to is used as seen; otherwise only a list that belongs to the text in the box
    // (the last list stays visible while the next loads, and "AAPL" must not open the "Toyota" list's top row)
    const chosenRow = showMenu && activeIdx >= 0;
    const fresh = debouncedQuery.trim() === query.trim() && !isFetching;
    run(pickSearch(query, chosenRow || fresh ? suggestions : [], chosenRow ? activeIdx : -1));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (showMenu && e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(Math.min(targetIdx + 1, suggestions.length - 1));
    } else if (showMenu && e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(Math.max(targetIdx - 1, 0));
    }
  }

  const menuId = `${id}-menu`;
  const errorId = `${id}-error`;

  return (
    <div className="flex w-full max-w-[700px] flex-col gap-3 md:gap-4">
      <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3">
        <div ref={containerRef} className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] sm:left-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
            <Input
              id={SEARCH_INPUT_ID}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setBadChar(null);
                setOpen(true);
                setActiveIdx(-1);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => setOpen(true)}
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              // Phones: 14 px and less padding, so the whole placeholder fits at 390 px; room for the spinner only while it shows
              className={cn('h-[52px] pl-10 text-body sm:pl-11 sm:text-base', isFetching ? 'pr-10' : 'pr-3 sm:pr-10')}
              maxLength={SEARCH_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showMenu}
              aria-controls={menuId}
              aria-activedescendant={showMenu && targetIdx >= 0 ? `${menuId}-${targetIdx}` : undefined}
              aria-invalid={badChar ? true : undefined}
              aria-describedby={badChar ? errorId : undefined}
            />
            {isFetching && (
              <Loader2 className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-subtle-foreground" aria-hidden />
            )}

            {showMenu && (
              <ul
                id={menuId}
                role="listbox"
                aria-label={t('searchGroupStocks')}
                className="absolute top-full left-0 z-50 mt-1 flex max-h-80 w-full flex-col gap-0.5 overflow-y-auto rounded-lg border bg-card p-1.5 shadow-popover"
              >
                <li role="presentation" className="px-2.5 pt-2 pb-0.5 text-label text-subtle-foreground uppercase">
                  {t('searchGroupStocks')}
                </li>
                {suggestions.map((s, idx) => {
                  const selected = idx === targetIdx;
                  return (
                    <li
                      key={s.ticker}
                      id={`${menuId}-${idx}`}
                      role="option"
                      aria-selected={selected}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setQuery(displayTicker(s.ticker));
                        run({ ticker: s.ticker, name: s.name });
                      }}
                      onMouseEnter={() => setActiveIdx(idx)}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-sm px-2.5 py-2 text-body',
                        selected ? 'bg-info font-semibold text-link' : 'hover:bg-hover',
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {displayTicker(s.ticker)} {s.name}
                      </span>
                      {s.exchange && <span className="shrink-0 text-caption font-normal text-subtle-foreground">{s.exchange}</span>}
                      {selected && <Check className="size-4 shrink-0" aria-hidden />}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {badChar && (
            <p id={errorId} className="flex items-start gap-1 text-caption text-down">
              <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
              {t('searchInvalid', { symbol: badChar })}
            </p>
          )}
        </div>

        <Button size="lg" loading={isLoading} onClick={submit} className="h-[52px] w-full sm:w-auto">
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
            onClick={() => {
              setQuery(label);
              setBadChar(null);
              run({ ticker, name });
            }}
          >
            {label}
            <span className="hidden md:inline">{name}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
