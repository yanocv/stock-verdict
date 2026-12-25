import { NextResponse } from 'next/server';
import { getVerdictLog } from '@/lib/db/instances';
import { portfolioStoreFor } from '@/lib/portfolio/storeFor';
import { portfolioFailure, portfolioMutationBlocked } from '@/lib/portfolio/localOnly';
import { buildPortfolioView } from '@/lib/portfolio/portfolioView';
import { closesOnce } from '@/lib/portfolio/yearCloses';
import { fetchIndexPrices } from '@/lib/analysis/analyzeStock';
import { priceMap, runDailyCheck } from '@/lib/portfolio/runDailyCheck';
import { fetchPrices, USD_JPY } from '@/lib/services/quoteService';

/** POST: run the daily check now with live prices (CALCULATIONS §11). */
export async function POST(req: Request) {
  const blocked = portfolioMutationBlocked(req);
  if (blocked) {return blocked;}
  const store = await portfolioStoreFor(req);
  if (!store) {return portfolioFailure('unavailable');}
  const live = await fetchPrices([...(await store.openPositions()).map((p) => p.ticker), USD_JPY]);
  const log = await getVerdictLog();
  const closes = closesOnce();
  const summary = await runDailyCheck(store, log, priceMap(live), { trigger: 'manual', closesFor: closes });
  return NextResponse.json({ summary, view: await buildPortfolioView(store, log, live, new Date(), closes, await fetchIndexPrices()) });
}
