import { LiveTimeoutError } from '@/lib/demo/savedData';

/**
 * Why a stock check failed (CALCULATIONS §1.2), sent to the browser as `code`
 * so the page shows the matching designed state in the user's language and
 * never the raw message: not_found (no such ticker, or not a ticker at all),
 * timeout (Yahoo took longer than LIVE_TIMEOUT_MS), live_down (Yahoo failed
 * otherwise), busy (too many checks from one address, CALCULATIONS §1.4),
 * server (anything on our side).
 */
export type StockFailureCode = 'not_found' | 'timeout' | 'live_down' | 'busy' | 'server';

export const FAILURE_STATUS: Record<StockFailureCode, number> = {
  not_found: 404,
  timeout: 504,
  live_down: 503,
  busy: 429,
  server: 500,
};

/** The route's error body: the code only; the message stays in the server log */
export interface StockFailureBody {
  code: StockFailureCode;
}

export class StockFailure extends Error {
  constructor(readonly code: StockFailureCode, cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = 'StockFailure';
  }
}

/** Yahoo's answer for an unknown symbol ("Quote not found for symbol: X", "No fundamentals data found …") */
export function isUnknownTicker(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /not found|no symbol|no fundamentals data found/i.test(message);
}

/** A failure while reading live data from Yahoo (with no saved check to fall back on) */
export function liveFailure(error: unknown): StockFailure {
  if (isUnknownTicker(error)) {
    return new StockFailure('not_found', error);
  }
  return new StockFailure(error instanceof LiveTimeoutError ? 'timeout' : 'live_down', error);
}

/** Status and body for any error the stock route catches */
export function failureResponse(error: unknown): { status: number; body: StockFailureBody } {
  const failure = error instanceof StockFailure ? error : new StockFailure('server', error);
  return { status: FAILURE_STATUS[failure.code], body: { code: failure.code } };
}
