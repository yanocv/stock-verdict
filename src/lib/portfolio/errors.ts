/**
 * Why a portfolio request was refused (CALCULATIONS §11). The API sends only
 * the code (and the numbers a message needs); the page shows the message for
 * it in the user's language. Client-safe: no server imports.
 */
export const PORTFOLIO_ERROR_CODES = [
  /** No database (503) */
  'unavailable',
  /** A value in the request is missing or out of range (400) */
  'invalid',
  /** The position is closed or isn't the user's (400) */
  'not_open',
  /** More shares than the position holds (400; `max`: shares held) */
  'too_many_shares',
  /** A sale dated before the position was bought (400) */
  'sold_before_bought',
  /** A change sent from another site's page (403) */
  'cross_site',
  /** A change sent as anything but JSON (415) */
  'not_json',
  /** The portfolio API exists only off the live site for now (404) */
  'not_found',
  /** Anything else (500), or a reply the page couldn't read */
  'server',
] as const;

export type PortfolioErrorCode = (typeof PORTFOLIO_ERROR_CODES)[number];

export const isPortfolioErrorCode = (v: unknown): v is PortfolioErrorCode =>
  typeof v === 'string' && (PORTFOLIO_ERROR_CODES as readonly string[]).includes(v);

/** Thrown by the store when it refuses a change; the route sends its code and params */
export class PortfolioError extends Error {
  constructor(
    readonly code: PortfolioErrorCode,
    readonly params: Record<string, number> = {}
  ) {
    super(code);
    this.name = 'PortfolioError';
  }
}
