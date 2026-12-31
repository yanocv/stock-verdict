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
