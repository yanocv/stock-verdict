import type { IndexMarket } from '@/lib/portfolio/vsIndex';
import type { PortfolioErrorCode } from '@/lib/portfolio/errors';

/** Index each market's positions are compared with (fixed names) */
export const INDEX_NAMES: Record<IndexMarket, string> = { JP: 'TOPIX', US: 'S&P 500' };

/** Message key for each reason the portfolio API refuses a request (CALCULATIONS §11) */
export const PORTFOLIO_ERROR_KEYS: Record<PortfolioErrorCode, string> = {
  unavailable: 'apiErrUnavailable',
  invalid: 'apiErrInvalid',
  not_open: 'pfErrNotOpen',
  too_many_shares: 'pfErrTooManyShares',
  sold_before_bought: 'pfErrSoldBeforeBought',
  cross_site: 'apiErrCrossSite',
  not_json: 'apiErrNotJson',
  not_found: 'apiErrNotFound',
  server: 'apiErrServer',
};
