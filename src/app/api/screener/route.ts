import { fetchMacroData } from '@/lib/services/macroService';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import {
  analyzeStock,
  fetchStockInputs,
  logVerdict,
  marketInputs,
  fetchIndexPrices,
  type MarketInputs,
} from '@/lib/analysis/analyzeStock';

/**
 * Nikkei screener: runs the same analysis as the stock page
 * (lib/analysis/analyzeStock.ts) over the fixed list in NIKKEI_UNIVERSE (the
 * full Nikkei 225), in list order. The only difference: AI research is read
 * from what was saved (never started here), so a scan costs no API budget.
 * About 900 Yahoo requests per scan (4 per stock), 3 stocks at a time; a
 * stock whose fetch fails is retried once after RETRY_DELAY_MS (Yahoo
 * throttles bursts).
 */
export interface ScreenerResult {
  ticker: string;
  name: string;
  sector: string;
  recommendation: 'BUY' | 'WAIT' | 'AVOID';
  score: number;
  currentPrice: number;
  currency: string;
  fairValue: number | null;
  upside: number | null;
  /** Data warnings (CALCULATIONS §6.4a); any of them blocks a BUY */
  dataWarnings: number;
  error?: string;
}

const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const RETRY_DELAY_MS = 2000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function processTicker(ticker: string, name: string, sector: string, market: MarketInputs): Promise<ScreenerResult> {
  const inputs = await fetchStockInputs(ticker);
  const analysis = await analyzeStock(ticker, inputs, market, { research: 'saved', sectorHint: sector });
  logVerdict(analysis, 'screener');

  const { overview, verdict } = analysis;
  const upside =
    verdict.fairValue !== null && overview.currentPrice > 0
      ? Math.round(((verdict.fairValue - overview.currentPrice) / overview.currentPrice) * 100)
      : null;

  return {
    ticker,
    name: overview.name || name,
    sector: overview.sector || sector,
    recommendation: verdict.recommendation,
    score: verdict.scores.overall,
    currentPrice: overview.currentPrice,
    currency: overview.currency,
    fairValue: verdict.fairValue,
    upside,
    dataWarnings: verdict.dataWarnings?.length ?? 0,
  };
}

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        // Fetch macro once — shared across all tickers
        const [macroData, indexPrices] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
        const market = marketInputs(macroData, indexPrices);

        let processed = 0;
        const total = NIKKEI_UNIVERSE.length;

        for (let i = 0; i < total; i += BATCH_SIZE) {
          const batch = NIKKEI_UNIVERSE.slice(i, i + BATCH_SIZE);

          const batchResults = await Promise.allSettled(
            batch.map(({ ticker, name, sector }) =>
              processTicker(ticker, name, sector, market).catch(async () => {
                await sleep(RETRY_DELAY_MS);
                return processTicker(ticker, name, sector, market);
              })
            )
          );

          for (let j = 0; j < batchResults.length; j++) {
            processed++;
            const r = batchResults[j]!;
            const meta = batch[j]!;

            if (r.status === 'fulfilled') {
              send({ ...r.value, processed, total });
            } else {
              send({
                ticker: meta.ticker,
                name: meta.name,
                sector: meta.sector,
                recommendation: 'AVOID' as const,
                score: 0,
                currentPrice: 0,
                currency: 'JPY',
                fairValue: null,
                upside: null,
                dataWarnings: 0,
                error: 'Failed to fetch data',
                processed,
                total,
              });
            }
          }

          if (i + BATCH_SIZE < total) {
            await sleep(BATCH_DELAY_MS);
          }
        }

        send({ done: true, total });
      } catch (err) {
        send({ done: true, total: NIKKEI_UNIVERSE.length, fatalError: err instanceof Error ? err.message : 'Unknown error' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}

// Keep the route dynamic (no static caching)
export const dynamic = 'force-dynamic';
