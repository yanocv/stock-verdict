import { NextResponse } from 'next/server';
import { getTrackStore } from '@/lib/db/instances';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { fetchAdjustedCloses } from '@/lib/services/adjustedPrices';
import { buildTrackRecord } from '@/lib/track/trackRecord';

/** GET: every cohort judged against TOPIX with live prices (CALCULATIONS §12). Local only. */
export async function GET() {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await getTrackStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  return NextResponse.json(await buildTrackRecord(store, fetchAdjustedCloses));
}
