import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getPortfolioStore, getVerdictLog } from '@/lib/db/instances';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { buildPortfolioView } from '@/lib/portfolio/portfolioView';
import { newPositionRequest } from '@/lib/portfolio/requests';
import { fetchPrices } from '@/lib/services/quoteService';

/** GET: open positions with live prices, levels, rules and alerts. POST: add a position. */
export async function GET() {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = getPortfolioStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const prices = await fetchPrices(store.openPositions().map((p) => p.ticker));
  return NextResponse.json(buildPortfolioView(store, getVerdictLog(), prices));
}

export async function POST(req: NextRequest) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = getPortfolioStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const body = newPositionRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Invalid request' }, { status: 400 });}
  const verdict = getVerdictLog()?.latest(body.data.ticker)?.recommendation ?? null;
  const id = store.addPosition({ ...body.data, verdict });
  return NextResponse.json({ id }, { status: 201 });
}
