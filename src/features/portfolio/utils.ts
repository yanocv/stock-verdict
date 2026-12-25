import { ApiError, errorKey } from '@/utils/apiError';
import { PORTFOLIO_ERROR_KEYS } from './constants';

/** Message key and numbers for a failed portfolio call (CALCULATIONS §11): the page passes them to t() */
export function portfolioErrorMessage(err: unknown): { key: string; values: Record<string, number> } {
  return { key: errorKey(err, PORTFOLIO_ERROR_KEYS), values: err instanceof ApiError ? err.params : {} };
}

/** A difference of two returns in percentage points, signed, 1 decimal: 0.052 → +5.2, −0.031 → −3.1 */
export function signedPoints(diff: number): string {
  const abs = Math.abs(diff * 100).toFixed(1);
  return Number(abs) === 0 ? abs : `${diff > 0 ? '+' : '−'}${abs}`;
}
