import { NextResponse } from 'next/server';
import { getPortfolioStore, getVerdictLog } from '@/lib/db/instances';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { buildPortfolioView } from '@/lib/portfolio/portfolioView';
import { runDailyCheck } from '@/lib/portfolio/runDailyCheck';
import { fetchPrices } from '@/lib/services/quoteService';

/** POST: run the daily check now with live prices (CALCULATIONS §11). */
export async function POST() {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = getPortfolioStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const live = await fetchPrices(store.openPositions().map((p) => p.ticker));
  const prices = Object.fromEntries(Object.entries(live).map(([t, q]) => [t, q.price]));
  const log = getVerdictLog();
  const summary = runDailyCheck(store, log, prices);
  return NextResponse.json({ summary, view: buildPortfolioView(store, log, live) });
}
