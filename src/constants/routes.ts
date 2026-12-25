/** Every page path in one place; links and redirects use these, never a hard-coded string */
export const ROUTES = {
  HOME: '/',
  SCREENER: '/screener',
  SIMULATOR: '/simulator',
  PORTFOLIO: '/portfolio',
  TRACK_RECORD: '/track-record',
  HOW_IT_WORKS: '/how-it-works',
  /** Terms of use and privacy policy on one page (#29), sections #terms and #privacy */
  LEGAL: '/legal',
} as const;

/** The two parts of the legal page, for links that open one of them (footer, later sign-up) */
export const LEGAL_HREF = {
  TERMS: `${ROUTES.LEGAL}#terms`,
  PRIVACY: `${ROUTES.LEGAL}#privacy`,
} as const;

/** Log in page: null until accounts exist (#32); the 401 screen shows Log in only once it is set */
export const LOGIN_HREF: string | null = null;

/** Pages outside the app: the docs site, and its dated decisions (the change log How it works links to) */
export const EXTERNAL_LINKS = {
  DOCS: 'https://yanocv.github.io/stock-verdict/',
  CHANGE_LOG: 'https://yanocv.github.io/stock-verdict/project/decisions',
  /** Where questions about the terms and the privacy policy go until there is a contact address */
  ISSUES: 'https://github.com/yanocv/stock-verdict/issues',
} as const;

/** Home with one stock opened (the screener's links use this) */
export function stockHref(ticker: string): string {
  return `${ROUTES.HOME}?${new URLSearchParams({ ticker }).toString()}`;
}

/** Simulator prefilled from a verdict card: ticker, currency, buy, sell, shares */
export function simulatorHref(params: Record<string, string>): string {
  return `${ROUTES.SIMULATOR}?${new URLSearchParams(params).toString()}`;
}
