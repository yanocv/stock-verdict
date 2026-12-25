import { useEffect, useCallback } from 'react';
import { create } from 'zustand';

// ── Types ──────────────────────────────────────────────────────────────────────
export const WATCHLIST_TAGS = ['long-term', 'swing', 'dividend', 'JP', 'US', 'growth', 'value'] as const;
export type WatchlistTag = (typeof WATCHLIST_TAGS)[number];

export interface WatchlistEntry {
  ticker: string;
  name: string;
  addedAt: string; // ISO date string
  notes: string;
  tags: WatchlistTag[];
  targetBuyPrice: number | null;
  targetSellPrice: number | null;
}

// ── Store ──────────────────────────────────────────────────────────────────────
interface WatchlistState {
  entries: WatchlistEntry[];
  hydrated: boolean;
  add: (entry: Omit<WatchlistEntry, 'addedAt'>) => void;
  remove: (ticker: string) => void;
  update: (ticker: string, patch: Partial<Omit<WatchlistEntry, 'ticker' | 'addedAt'>>) => void;
  has: (ticker: string) => boolean;
  _hydrate: () => void;
}

const STORAGE_KEY = 'sv-watchlist-v1';

const text = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);
const price = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

/**
 * The entries saved in this browser, checked one by one: an entry without a
 * ticker is dropped, a missing or odd field gets its default, the first of
 * two entries for one ticker is kept. One bad entry (an older version, or a
 * hand edit) never breaks the list.
 */
export function readWatchlist(parsed: unknown): WatchlistEntry[] {
  if (!Array.isArray(parsed)) {return [];}
  const seen = new Set<string>();
  const out: WatchlistEntry[] = [];
  for (const raw of parsed as unknown[]) {
    if (!raw || typeof raw !== 'object') {continue;}
    const e = raw as Record<string, unknown>;
    const ticker = typeof e.ticker === 'string' ? e.ticker.trim() : '';
    if (!ticker || ticker.length > 20 || seen.has(ticker)) {continue;}
    seen.add(ticker);
    out.push({
      ticker,
      name: text(e.name, ticker),
      addedAt: text(e.addedAt, ''),
      notes: text(e.notes, ''),
      tags: Array.isArray(e.tags) ? e.tags.filter((t): t is WatchlistTag => (WATCHLIST_TAGS as readonly unknown[]).includes(t)) : [],
      targetBuyPrice: price(e.targetBuyPrice),
      targetSellPrice: price(e.targetSellPrice),
    });
  }
  return out;
}

function loadFromStorage(): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? readWatchlist(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function saveToStorage(entries: WatchlistEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // storage quota exceeded or unavailable — fail silently
  }
}

export const useWatchlistStore = create<WatchlistState>((set, get) => ({
  entries: [],
  hydrated: false,

  _hydrate: () => {
    const entries = loadFromStorage();
    set({ entries, hydrated: true });
  },

  add: (entry) => {
    const exists = get().entries.some((e) => e.ticker === entry.ticker);
    if (exists) {return;}
    const newEntry: WatchlistEntry = {
      ...entry,
      addedAt: new Date().toISOString(),
    };
    const next = [...get().entries, newEntry];
    saveToStorage(next);
    set({ entries: next });
  },

  remove: (ticker) => {
    const next = get().entries.filter((e) => e.ticker !== ticker);
    saveToStorage(next);
    set({ entries: next });
  },

  update: (ticker, patch) => {
    const next = get().entries.map((e) =>
      e.ticker === ticker ? { ...e, ...patch } : e,
    );
    saveToStorage(next);
    set({ entries: next });
  },

  has: (ticker) => get().entries.some((e) => e.ticker === ticker),
}));

// ── Public hook ────────────────────────────────────────────────────────────────
/**
 * Watchlist hook — call in any client component that needs watchlist access.
 * Handles hydration from localStorage automatically.
 */
export function useWatchlist() {
  const { entries, hydrated, add, remove, update, _hydrate } = useWatchlistStore();

  useEffect(() => {
    if (!hydrated) {_hydrate();}
  }, [hydrated, _hydrate]);

  // Read from `entries`, not the store's own `has` (which reads live state
  // through get()): the React Compiler caches a call whose function and
  // arguments haven't changed, so a getter like that would keep a stale answer.
  const has = useCallback((ticker: string) => entries.some((e) => e.ticker === ticker), [entries]);

  const toggle = useCallback(
    (entry: Omit<WatchlistEntry, 'addedAt'>) => {
      if (has(entry.ticker)) {
        remove(entry.ticker);
      } else {
        add(entry);
      }
    },
    [has, add, remove],
  );

  return {
    entries,
    hydrated,
    add,
    remove,
    update,
    toggle,
    has,
  };
}