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
  normalizeTicker,
} from '@/lib/analysis/analyzeStock';
import type { StockVerdictResponse } from '@/types';
import { LIVE_TIMEOUT_MS, readSavedStock, withTimeout } from '@/lib/demo/savedData';
import { failureResponse, liveFailure } from '@/lib/analysis/stockFailure';

/** The AI summary was asked for (a key is set) but none came back: the page shows "Summary unavailable" */
const narrativeFailed = (narrative: string | null) => narrative === null && Boolean(process.env.ANTHROPIC_API_KEY);

/**
 * Full analysis of one stock. The pipeline (data corrections, fair value,
 * verdict, lenses, Japan filter) is shared with the screener in
 * lib/analysis/analyzeStock.ts; this route adds live AI research and the AI
 * narrative. When Yahoo fails or is too slow, the saved analysis from
 * data/demo/ is returned with `savedAsOf` (CALCULATIONS §1.2).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;

  if (!ticker || ticker.trim().length === 0) {
    return NextResponse.json(
      { error: 'Ticker symbol is required', code: 'not_found' },
      { status: 400 }
    );
  }

  const normalizedTicker = normalizeTicker(ticker);

  try {
    const locale = request.headers.get('x-locale') ?? 'en';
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
      const aiNarrative = await generateAINarrative({
        overview: saved.analysis.overview,
        financials: saved.analysis.financials,
        verdict: saved.analysis.verdict,
        news: saved.analysis.news,
        macroData: saved.analysis.macroData,
        locale,
      });
      const fallback: StockVerdictResponse = { ...saved.analysis, aiNarrative, aiNarrativeFailed: narrativeFailed(aiNarrative), savedAsOf: saved.savedAt };
      return NextResponse.json(fallback);
    }
    const [inputs, macroData, indexPrices] = live;
    const analysis = await analyzeStock(normalizedTicker, inputs, marketInputs(macroData, indexPrices), { research: 'live' });

    // AI narrative (null if no key or the call fails)
    const aiNarrative = await generateAINarrative({
      overview: analysis.overview,
      financials: analysis.financials,
      verdict: analysis.verdict,
      news: analysis.news,
      macroData,
      locale,
    });

    const response: StockVerdictResponse = { ...analysis, aiNarrative, aiNarrativeFailed: narrativeFailed(aiNarrative) };

    // Decision journal: saved after the response is sent, so it never delays it
    after(() => logVerdict(analysis, 'full'));

    return NextResponse.json(response);
  } catch (error: unknown) {
    const { status, body } = failureResponse(error);
    if (body.code === 'server') {
      console.error(`[API] /api/stock/${ticker} error:`, error);
    }
    return NextResponse.json(body, { status });
  }
}
