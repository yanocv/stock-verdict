import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { getVerdictLog } from '@/lib/db/instances';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked, portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { buildPortfolioView } from '@/lib/portfolio/portfolioView';
import { closesOnce } from '@/lib/portfolio/yearCloses';
import { fetchIndexPrices } from '@/lib/analysis/analyzeStock';
import { newPositionRequest } from '@/lib/portfolio/requests';
import { autoCheckIfDue } from '@/lib/portfolio/runDailyCheck';
import { fetchPrices, USD_JPY } from '@/lib/services/quoteService';

/**
 * GET: open positions with live prices, levels, rules and alerts; runs the
 * daily check first when a market has closed since the last one (step 5b.3),
 * at most once per close however many page loads come at once (CALCULATIONS §11).
 * POST: add a position.
 */
export async function GET(req: Request) {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const prices = await fetchPrices([...(await store.openPositions()).map((p) => p.ticker), USD_JPY]);
  const log = await getVerdictLog();
  const closes = closesOnce();
  const autoCheck = await autoCheckIfDue(store, log, prices, new Date(), closes);
  return NextResponse.json({ ...(await buildPortfolioView(store, log, prices, new Date(), closes, await fetchIndexPrices())), autoCheck });
}

export async function POST(req: NextRequest) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const body = newPositionRequest.safeParse(await req.json().catch(() => null));
  if (!body.success) {return portfolioFailure('invalid');}
  const log = await getVerdictLog();
  const verdict = (log ? await log.latest(body.data.ticker) : null)?.recommendation ?? null;
  const id = await store.addPosition({ ...body.data, verdict });
  return NextResponse.json({ id }, { status: 201 });
}
