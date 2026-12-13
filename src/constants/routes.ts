/** Every page path in one place; links and redirects use these, never a hard-coded string */
export const ROUTES = {
  HOME: '/',
  SCREENER: '/screener',
  SIMULATOR: '/simulator',
  PORTFOLIO: '/portfolio',
  TRACK_RECORD: '/track-record',
  HOW_IT_WORKS: '/how-it-works',
} as const;

/** Log in page: null until accounts exist (#32); the 401 screen shows Log in only once it is set */
export const LOGIN_HREF: string | null = null;

/** Pages outside the app: the docs site, and its dated decisions (the change log How it works links to) */
export const EXTERNAL_LINKS = {
  DOCS: 'https://yanocv.github.io/stock-verdict/',
  CHANGE_LOG: 'https://yanocv.github.io/stock-verdict/project/decisions',
} as const;

/** Home with one stock opened (the screener's links use this) */
export function stockHref(ticker: string): string {
  return `${ROUTES.HOME}?${new URLSearchParams({ ticker }).toString()}`;
}

/** Simulator prefilled from a verdict card: ticker, currency, buy, sell, shares */
export function simulatorHref(params: Record<string, string>): string {
  return `${ROUTES.SIMULATOR}?${new URLSearchParams(params).toString()}`;
}
