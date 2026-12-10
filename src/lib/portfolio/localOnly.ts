import { NextResponse } from 'next/server';

/**
 * Personal pages (portfolio, track record) have no sign-in yet, so their API
 * answers only outside production (same rule as the debug routes). Returns
 * the 404 to send, or null.
 */
export function portfolioUnavailable(): NextResponse | null {
  return process.env.NODE_ENV === 'production' ? NextResponse.json({ error: 'Not found' }, { status: 404 }) : null;
}
