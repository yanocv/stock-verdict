import type { SearchSuggestion } from '@/lib/search/suggestions';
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

/** Tokyo tickers without the ".T": "7203.T" → "7203" (how the app lists them) */
export function displayTicker(ticker: string): string {
  return ticker.replace(/\.T$/i, '');
}

/** Whether the text is this ticker typed in full: AAPL, or 7203 or 7203.T for 7203.T (any case, full-width too) */
export function isExactTicker(query: string, ticker: string): boolean {
  const text = query.normalize('NFKC').trim().toUpperCase();
  return ticker.toUpperCase() === text || displayTicker(ticker).toUpperCase() === text;
}

export type SearchPick = { ticker: string; name: string | null };

/**
 * The suggestion Enter or "Check" opens when none is highlighted: the one whose
 * ticker is exactly what was typed (AAPL, 7203 for 7203.T), else the top one (a
 * company name such as "Toyota" opens 7203.T); -1 when there are none.
 */
export function defaultPickIdx(query: string, suggestions: SearchSuggestion[]): number {
  const exact = suggestions.findIndex((s) => isExactTicker(query, s.ticker));
  return exact >= 0 ? exact : suggestions.length > 0 ? 0 : -1;
}

/**
 * What a search box opens (CALCULATIONS §1.3): the highlighted suggestion, else
 * the default one (`defaultPickIdx`), else the text as typed, normalised
 * (`normalizeTicker`: 7203 → 7203.T, full-width ７２０３ too) when suggestions
 * aren't loaded or none were found.
 */
export function pickSearch(query: string, suggestions: SearchSuggestion[], activeIdx: number): SearchPick | null {
  const text = query.trim();
  if (!text) {
    return null;
  }
  const chosen = suggestions[activeIdx >= 0 ? activeIdx : defaultPickIdx(text, suggestions)];
  return chosen ? { ticker: chosen.ticker, name: chosen.name } : { ticker: normalizeTicker(text), name: null };
}
