import type { NextRequest } from 'next/server';
import { after, NextResponse } from 'next/server';
import { fetchMacroData } from '@/lib/services/macroService';
import { generateAINarrative } from '@/lib/services/claudeService';
import {
  analyzeStock,
  fetchStockInputs,
  logVerdict,
  marketInputs,
  fetchIndexPrices,
  type StockAnalysis,
} from '@/lib/analysis/analyzeStock';
import type { StockVerdictResponse } from '@/types';
import { LIVE_TIMEOUT_MS, readSavedStock, withTimeout } from '@/lib/demo/savedData';
import { failureResponse, liveFailure, type StockFailureCode } from '@/lib/analysis/stockFailure';
import { isTickerShape, normalizeTicker } from '@/lib/tickers';
import { clientIp, createRateLimit } from '@/lib/rateLimit';
import { getNarrative, narrativeUnavailable, readNarrativeConfig } from '@/lib/narrative/getNarrative';
import { narrativeLocale, type NarrativeLocale } from '@/lib/narrative/prompt';
import { getResearchStore } from '@/lib/db/instances';

/** Stock checks per visitor address a minute that reach the server (CALCULATIONS §1.4); cached answers don't count */
const STOCK_CHECKS_PER_MINUTE = 30;
const limit = createRateLimit({ limit: STOCK_CHECKS_PER_MINUTE, windowMs: 60_000 });

/**
 * A complete live answer may be kept by the CDN for 5 minutes (plus 10 served
 * stale while it refreshes): the answer depends only on the URL (ticker and
 * ?lang=), never on who asks. Saved-data fallbacks, a missing summary and
 * research still running are not kept, so a retry gets a fresh answer.
 */
const CACHE_LIVE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=600';
const NO_STORE = 'no-store';

function failure(code: StockFailureCode, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json({ code }, { status, headers: { 'Cache-Control': NO_STORE, ...headers } });
}

/** The AI summary for a finished analysis (cached, capped; CALCULATIONS §7.5) */
async function summaryFor(analysis: StockAnalysis, locale: NarrativeLocale) {
  const outcome = await getNarrative(
    {
      overview: analysis.overview, financials: analysis.financials, verdict: analysis.verdict, news: analysis.news,
      macroData: analysis.macroData, decisionPrice: analysis.decisionPrice, locale,
    },
    { config: readNarrativeConfig(), store: await getResearchStore().catch(() => null), generate: generateAINarrative }
  );
  return { aiNarrative: outcome.text, aiNarrativeFailed: narrativeUnavailable(outcome) };
}

/**
 * Full analysis of one stock. The pipeline (data corrections, fair value,
 * verdict, lenses, Japan filter) is shared with the screener in
 * lib/analysis/analyzeStock.ts; this route adds live AI research and the AI
 * summary. The ticker is normalised and checked before any outside call
 * (CALCULATIONS §1.3), the language comes from ?lang= (en, ja, pt). When
 * Yahoo fails or is too slow, the saved analysis from data/demo/ is returned
 * with `savedAsOf` (CALCULATIONS §1.2). Errors carry only a `code`.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const normalizedTicker = normalizeTicker((await params).ticker);
  if (!isTickerShape(normalizedTicker)) {
    return failure('not_found', 400);
  }
  const allowed = limit.hit(clientIp(request.headers));
  if (!allowed.ok) {
    return failure('busy', 429, { 'Retry-After': String(allowed.retryAfterS) });
  }
  const locale = narrativeLocale(request.nextUrl.searchParams.get('lang'));

  try {
    let live;
    try {
      // Yahoo slower than LIVE_TIMEOUT_MS counts as failed (CALCULATIONS §1.2)
      live = await withTimeout(
        Promise.all([fetchStockInputs(normalizedTicker), fetchMacroData(), fetchIndexPrices()]),
        LIVE_TIMEOUT_MS
      );
    } catch (liveError) {
      // Any live failure falls back to the saved analysis, if there is one (only real tickers have one);
      // otherwise it is sorted into not found / timeout / live down (CALCULATIONS §1.2)
      const saved = await readSavedStock(normalizedTicker);
      if (!saved) {throw liveFailure(liveError);}
      console.warn(`[API] /api/stock/${normalizedTicker}: live data failed, using saved data of ${saved.savedAt}`);
      const fallback: StockVerdictResponse = { ...saved.analysis, ...(await summaryFor(saved.analysis, locale)), savedAsOf: saved.savedAt };
      return NextResponse.json(fallback, { headers: { 'Cache-Control': NO_STORE } });
    }
    const [inputs, macroData, indexPrices] = live;
    const analysis = await analyzeStock(normalizedTicker, inputs, marketInputs(macroData, indexPrices), {
      research: 'live',
      keepAlive: (work) => after(work),
    });
    const summary = await summaryFor(analysis, locale);
    const response: StockVerdictResponse = { ...analysis, ...summary };

    // Decision journal: saved after the response is sent, so it never delays it
    after(() => logVerdict(analysis, 'full'));

    const complete = !summary.aiNarrativeFailed && analysis.research.status !== 'pending';
    return NextResponse.json(response, { headers: { 'Cache-Control': complete ? CACHE_LIVE : NO_STORE } });
  } catch (error: unknown) {
    const { status, body } = failureResponse(error);
    if (body.code === 'server') {
      console.error(`[API] /api/stock/${normalizedTicker} error:`, error);
    }
    return failure(body.code, status);
  }
}
