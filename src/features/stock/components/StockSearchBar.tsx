'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, Loader2 } from 'lucide-react';
import { useSearchSuggestions } from '@/features/stock/hooks/useSearchSuggestions';

interface StockSearchBarProps {
  onSearch: (ticker: string) => void;
  isLoading?: boolean;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function StockSearchBar({ onSearch, isLoading = false }: StockSearchBarProps) {
  const t = useTranslations('common');
  const [query, setQuery] = useState('');
  // Open/closed is UI state; the suggestions themselves are server data (TanStack Query)
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const debouncedQuery = useDebounce(query, 280);
  const { suggestions, isFetching } = useSearchSuggestions(debouncedQuery);
  const showDropdown = open && suggestions.length > 0;

  // Close dropdown on outside click
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  const submit = useCallback((ticker: string) => {
    const upper = ticker.trim().toUpperCase();
    if (!upper) {return;}
    setQuery(upper);
    setOpen(false);
    onSearch(upper);
  }, [onSearch]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showDropdown) {
      if (e.key === 'Enter') {submit(query);}
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && suggestions[activeIdx]) {
        submit(suggestions[activeIdx].ticker);
      } else {
        submit(query);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-lg mx-auto">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIdx(-1);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setOpen(true)}
            placeholder={t('searchPlaceholder')}
            className="pr-8"
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={showDropdown}
          />
          {isFetching && (
            <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
        <Button
          onClick={() => submit(query)}
          disabled={isLoading || query.trim().length === 0}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          <span className="ml-1 hidden sm:inline">{t('searchButton')}</span>
        </Button>
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <ul
          className="absolute z-50 top-full left-0 w-full mt-1 bg-background border rounded-md shadow-lg overflow-hidden"
          role="listbox"
        >
          {suggestions.map((s, idx) => (
            <li
              key={s.ticker}
              role="option"
              aria-selected={idx === activeIdx}
              onMouseDown={() => submit(s.ticker)}
              onMouseEnter={() => setActiveIdx(idx)}
              className={`flex items-center justify-between px-3 py-2 cursor-pointer text-sm transition-colors ${
                idx === activeIdx ? 'bg-muted' : 'hover:bg-muted/60'
              }`}
            >
              <div>
                <span className="font-semibold">{s.ticker}</span>
                <span className="ml-2 text-muted-foreground truncate max-w-[220px] inline-block align-bottom">
                  {s.name}
                </span>
              </div>
              <span className="text-xs text-muted-foreground ml-2 shrink-0">{s.exchange}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}