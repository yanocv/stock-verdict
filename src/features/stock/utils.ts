import type { SearchSuggestion } from '@/app/api/search/route';
import { normalizeTicker } from '@/lib/tickers';

/**
 * Characters a search may contain: letters of any script (Toyota, トヨタ, Nestlé),
 * digits, spaces and the punctuation found in tickers and company names
 * (7203.T, BRK-B, AT&T, Macy's, 日本電信電話・NTT).
 */
const ALLOWED_CHAR = /[\p{L}\p{N}\s.\-&'’,()・]/u;

/** The first character a search may not contain (shown in the error), or null when the text is fine */
export function invalidSearchChar(query: string): string | null {
  for (const ch of query) {
    if (!ALLOWED_CHAR.test(ch)) {
      return ch;
    }
  }
  return null;
}

/** Tokyo tickers without the ".T": "7203.T" → "7203" (how Home lists them) */
export function displayTicker(ticker: string): string {
  return ticker.replace(/\.T$/i, '');
}

export type SearchPick = { ticker: string; name: string | null };

/**
 * The suggestion "Check" opens when none is highlighted: the one whose ticker is
 * exactly what was typed (AAPL, 7203 for 7203.T), else the top one (a company
 * name such as "Toyota" opens 7203.T); -1 when there are none.
 */
export function defaultPickIdx(query: string, suggestions: SearchSuggestion[]): number {
  const text = query.normalize('NFKC').trim().toUpperCase();
  const exact = suggestions.findIndex((s) => s.ticker.toUpperCase() === text || displayTicker(s.ticker).toUpperCase() === text);
  return exact >= 0 ? exact : suggestions.length > 0 ? 0 : -1;
}

/**
 * What "Check" opens: the highlighted suggestion, else the default one
 * (`defaultPickIdx`), else the text as typed, normalised (`normalizeTicker`:
 * 7203 → 7203.T, full-width ７２０３ too) when suggestions aren't loaded or none were found.
 */
export function pickSearch(query: string, suggestions: SearchSuggestion[], activeIdx: number): SearchPick | null {
  const text = query.trim();
  if (!text) {
    return null;
  }
  const chosen = suggestions[activeIdx >= 0 ? activeIdx : defaultPickIdx(text, suggestions)];
  return chosen ? { ticker: chosen.ticker, name: chosen.name } : { ticker: normalizeTicker(text), name: null };
}

/** Which designed error state a failed check shows on Home (Figma 01/02 error frames) */
export type StockErrorKind = 'notFound' | 'timeout' | 'liveDown' | 'busy' | 'offline' | 'server';

/** A failed stock check; the page shows the state for `kind`, never the raw message */
export class StockCheckError extends Error {
  constructor(readonly kind: StockErrorKind) {
    super(kind);
    this.name = 'StockCheckError';
  }
}

const CODE_KIND: Record<string, StockErrorKind> = {
  not_found: 'notFound',
  timeout: 'timeout',
  live_down: 'liveDown',
  busy: 'busy',
  server: 'server',
};

/**
 * The error state for a failed response: the route's `code` when it sent one
 * (CALCULATIONS §1.2), else by status (429 busy, 504 timeout, 503 live data
 * down). A 404 without a code is not "stock not found" but a page that isn't
 * ours (route missing, proxy), so it counts as a server error.
 */
export function stockErrorKind(status: number, code: unknown): StockErrorKind {
  if (typeof code === 'string' && code in CODE_KIND) {
    return CODE_KIND[code]!;
  }
  if (status === 429) {
    return 'busy';
  }
  if (status === 504) {
    return 'timeout';
  }
  if (status === 503) {
    return 'liveDown';
  }
  return 'server';
}
