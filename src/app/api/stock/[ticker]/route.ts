import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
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

function isNotFound(error: unknown): boolean {
  const message = error instanceof Error ? error.message : '';
  return message.includes('Not Found') || message.includes('no symbol');
}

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
      { error: 'Ticker symbol is required' },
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
      // An unknown ticker stays "not found"; anything else falls back to the saved analysis, if there is one
      const saved = isNotFound(liveError) ? null : await readSavedStock(normalizedTicker);
      if (!saved) {throw liveError;}
      console.warn(`[API] /api/stock/${normalizedTicker}: live data failed, using saved data of ${saved.savedAt}`);
      const aiNarrative = await generateAINarrative({
        overview: saved.analysis.overview,
        financials: saved.analysis.financials,
        verdict: saved.analysis.verdict,
        news: saved.analysis.news,
        macroData: saved.analysis.macroData,
        locale,
      });
      const fallback: StockVerdictResponse = { ...saved.analysis, aiNarrative, savedAsOf: saved.savedAt };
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

    const response: StockVerdictResponse = { ...analysis, aiNarrative };

    // Decision journal (never blocks the response)
    logVerdict(analysis, 'full');

    return NextResponse.json(response);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch stock data';

    if (isNotFound(error)) {
      return NextResponse.json(
        { error: `Ticker "${ticker}" not found. Try a valid symbol like AAPL or 7203.T` },
        { status: 404 }
      );
    }

    console.error(`[API] /api/stock/${ticker} error:`, error);
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
