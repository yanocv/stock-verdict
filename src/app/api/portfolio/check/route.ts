import { NextResponse } from 'next/server';
import { getPortfolioStore, getVerdictLog } from '@/lib/db/instances';
import { portfolioUnavailable } from '@/lib/portfolio/localOnly';
import { buildPortfolioView } from '@/lib/portfolio/portfolioView';
import { yearCloses } from '@/lib/portfolio/yearCloses';
import { fetchIndexPrices } from '@/lib/analysis/analyzeStock';
import { priceMap, runDailyCheck } from '@/lib/portfolio/runDailyCheck';
import { fetchPrices, USD_JPY } from '@/lib/services/quoteService';

/** POST: run the daily check now with live prices (CALCULATIONS §11). */
export async function POST() {
  const blocked = portfolioUnavailable();
  if (blocked) {return blocked;}
  const store = await getPortfolioStore();
  if (!store) {return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });}
  const live = await fetchPrices([...(await store.openPositions()).map((p) => p.ticker), USD_JPY]);
  const log = await getVerdictLog();
  const summary = await runDailyCheck(store, log, priceMap(live), 'manual');
  return NextResponse.json({ summary, view: await buildPortfolioView(store, log, live, new Date(), yearCloses, await fetchIndexPrices()) });
}
