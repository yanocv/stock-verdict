import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getPortfolioStore } from '@/lib/db/instances';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { saleRequest } from '@/lib/portfolio/requests';

/** POST: record a sale; the position closes when no shares are left. */
export async function POST(req: NextRequest) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await getPortfolioStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const body = saleRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });}
  const { positionId, ...sale } = body.data;
  try {
    await store.recordSale(positionId, sale);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Sale refused' }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
