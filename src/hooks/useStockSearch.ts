import { useEffect, useId, useState, type ComponentProps, type RefObject } from 'react';
import type { SearchSuggestion } from '@/lib/search/suggestions';
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH } from '@/constants/search';
import { defaultPickIdx, displayTicker, invalidSearchChar, pickSearch, type SearchPick } from '@/utils/search';
import { useDebounce } from './useDebounce';
import { useSearchSuggestions } from './useSearchSuggestions';

/** What the list under a search box shows and does (`SearchSuggestions`) */
export interface SearchMenu {
  id: string;
  open: boolean;
  suggestions: SearchSuggestion[];
  /** The row Enter opens: the one moved to, else the default one (`defaultPickIdx`), so the highlight never lies */
  activeIdx: number;
  hover: (idx: number) => void;
  choose: (idx: number) => void;
}

/** The invalid character a search held when it was sent, and the id the box points to */
export interface SearchErrorState {
  id: string;
  char: string;
}

interface StockSearchOptions {
  /** Gets the chosen stock */
  onPick: (pick: SearchPick) => void;
  /** The box and its list: a mouse press outside it closes the list */
  containerRef: RefObject<HTMLElement | null>;
  /** Empty the box once a stock is chosen (the header's; Home keeps the text) */
  clearOnPick?: boolean;
}

/**
 * One stock search box with suggestions, shared by Home's search and the
 * header's (also in How it works' menu), so both suggest and choose alike
 * (CALCULATIONS §1.3): the text, the suggestions for it after a pause in
 * typing, the highlighted row, the invalid-character error, and what Enter
 * opens (`pickSearch`). Returns the input's props (a combobox), the list's and
 * the error; `submit` and `choose` are for a Check button and Try chips.
 */
export function useStockSearch({ onPick, containerRef, clearOnPick = false }: StockSearchOptions) {
  const id = useId();
  const menuId = `${id}-menu`;
  const errorId = `${id}-error`;
  const [query, setQuery] = useState('');
  // Open/closed, highlight and the error are UI state; the suggestions are server data (TanStack Query)
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [badChar, setBadChar] = useState<string | null>(null);
  const debouncedQuery = useDebounce(query, SEARCH_DEBOUNCE_MS);
  const { suggestions, isFetching } = useSearchSuggestions(badChar ? '' : debouncedQuery);
  const showMenu = open && suggestions.length > 0;
  const targetIdx = activeIdx >= 0 ? activeIdx : defaultPickIdx(query, suggestions);

  // Close the list on a mouse press outside the box
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [containerRef]);

  function run(pick: SearchPick | null) {
    if (!pick) {
      return;
    }
    setOpen(false);
    setActiveIdx(-1);
    if (clearOnPick) {
      setQuery('');
    }
    onPick(pick);
  }

  /** Put a text in the box and open that stock (a row of the list, a Try chip) */
  function choose(text: string, pick: SearchPick) {
    setQuery(text);
    setBadChar(null);
    run(pick);
  }

  /** Enter or Check: an invalid character shows the error, anything else opens what `pickSearch` picks */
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

  const menu: SearchMenu = {
    id: menuId,
    open: showMenu,
    suggestions,
    activeIdx: targetIdx,
    hover: setActiveIdx,
    choose: (idx) => {
      const s = suggestions[idx];
      if (s) {
        choose(displayTicker(s.ticker), { ticker: s.ticker, name: s.name });
      }
    },
  };

  const inputProps = {
    value: query,
    onChange: (e) => {
      setQuery(e.target.value);
      setBadChar(null);
      setOpen(true);
      setActiveIdx(-1);
    },
    onKeyDown: (e) => {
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
    },
    onFocus: () => setOpen(true),
    maxLength: SEARCH_MAX_LENGTH,
    autoComplete: 'off',
    spellCheck: false,
    enterKeyHint: 'search',
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': showMenu,
    'aria-controls': menuId,
    'aria-activedescendant': showMenu && targetIdx >= 0 ? `${menuId}-${targetIdx}` : undefined,
    'aria-invalid': badChar ? true : undefined,
    'aria-describedby': badChar ? errorId : undefined,
  } satisfies ComponentProps<'input'>;

  const error: SearchErrorState | null = badChar ? { id: errorId, char: badChar } : null;

  return { inputProps, menu, error, isFetching, submit, choose };
}
