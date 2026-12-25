import { NextResponse } from 'next/server';
import { mutationRefusal } from '@/lib/requestGuard';
import type { PortfolioErrorCode } from './errors';

const STATUS: Record<PortfolioErrorCode, number> = {
  unavailable: 503,
  invalid: 400,
  not_open: 400,
  too_many_shares: 400,
  sold_before_bought: 400,
  cross_site: 403,
  not_json: 415,
  not_found: 404,
  server: 500,
};

/**
 * A refused request: only the code, and the numbers its message needs; the
 * page shows the message in the user's language (CALCULATIONS §11)
 */
export function portfolioFailure(code: PortfolioErrorCode, params?: Record<string, number>): NextResponse {
  return NextResponse.json(params && Object.keys(params).length > 0 ? { code, params } : { code }, { status: STATUS[code] });
}

/**
 * Personal pages (portfolio, track record) have no sign-in yet, so their API
 * answers only outside production (same rule as the debug routes). Returns
 * the 404 to send, or null.
 */
export function portfolioUnavailable(): NextResponse | null {
  return process.env.NODE_ENV === 'production' ? portfolioFailure('not_found') : null;
}

/**
 * For POST, PUT and PATCH: the 404 on the live site, a change from another
 * site's page or not sent as JSON (`mutationRefusal`), or null to go on
 */
export function portfolioMutationBlocked(req: Request): NextResponse | null {
  const refusal = mutationRefusal(req);
  return portfolioUnavailable() ?? (refusal ? portfolioFailure(refusal) : null);
}
