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

/**
 * Full analysis of one stock. The pipeline (data corrections, fair value,
 * verdict, lenses, Japan filter) is shared with the screener in
 * lib/analysis/analyzeStock.ts; this route adds live AI research and the AI
 * narrative.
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
    const [inputs, macroData, indexPrices] = await Promise.all([fetchStockInputs(normalizedTicker), fetchMacroData(), fetchIndexPrices()]);
    const analysis = await analyzeStock(normalizedTicker, inputs, marketInputs(macroData, indexPrices), { research: 'live' });

    // AI narrative (null if no key or the call fails)
    const locale = request.headers.get('x-locale') ?? 'en';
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

    if (message.includes('Not Found') || message.includes('no symbol')) {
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
