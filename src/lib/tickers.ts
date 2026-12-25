/**
 * The one ticker rule for the whole app (CALCULATIONS §1.3): the stock route,
 * the services, the debug routes and the search boxes all go through
 * `normalizeTicker`. Client-safe (no server imports).
 */

/** A Tokyo code: four characters, a digit first, then digits or capital letters (7203, 285A, 130A since 2024) */
const TOKYO_CODE = /^[0-9][0-9A-Z]{3}$/;

/**
 * What a normalised ticker may look like before it is sent to Yahoo: a letter,
 * digit or ^ first, then letters, digits, `.`, `-`, `^` or `=`, at most 20 in all
 * (AAPL, BRK-B, 7203.T, ^N225, USDJPY=X). Anything else is answered "not found"
 * without an outside call.
 */
const TICKER_SHAPE = /^[A-Z0-9^][A-Z0-9.\-^=]{0,19}$/;

/**
 * "7203" → "7203.T"; also "285A" → "285A.T", full-width "７２０３" or
 * "７２０３．Ｔ" → "7203.T" (NFKC first, what a Japanese keyboard often types);
 * other symbols trimmed and upper-cased.
 */
export function normalizeTicker(ticker: string): string {
  const t = ticker.normalize('NFKC').trim().toUpperCase();
  return TOKYO_CODE.test(t) ? `${t}.T` : t;
}

/** True when a normalised ticker has the shape of a Yahoo symbol (`TICKER_SHAPE`) */
export function isTickerShape(ticker: string): boolean {
  return TICKER_SHAPE.test(ticker);
}

/** A Tokyo listing: "7203.T", "285A.T", or a bare code ("7203", "285A") */
export function isTokyoTicker(ticker: string): boolean {
  const t = ticker.trim().toUpperCase();
  return t.endsWith('.T') || TOKYO_CODE.test(t);
}
