/** Every page path in one place; links and redirects use these, never a hard-coded string */
export const ROUTES = {
  HOME: '/',
  SCREENER: '/screener',
  SIMULATOR: '/simulator',
  PORTFOLIO: '/portfolio',
  TRACK_RECORD: '/track-record',
} as const;

/** Pages outside the app: the docs site (How it works is a docs page for now, 04 Screen Transitions) */
export const EXTERNAL_LINKS = {
  DOCS: 'https://yanocv.github.io/stock-verdict/',
  HOW_IT_WORKS: 'https://yanocv.github.io/stock-verdict/verdict-engine',
} as const;

/** Home with one stock opened (the screener's links use this) */
export function stockHref(ticker: string): string {
  return `${ROUTES.HOME}?${new URLSearchParams({ ticker }).toString()}`;
}

/** Simulator prefilled from a verdict card: ticker, currency, buy, sell, shares */
export function simulatorHref(params: Record<string, string>): string {
  return `${ROUTES.SIMULATOR}?${new URLSearchParams(params).toString()}`;
}
