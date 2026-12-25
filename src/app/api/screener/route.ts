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
import { failedRow, screenerRow, type ScreenerResult } from '@/lib/screener/screenerRow';
import { fieldPresence } from '@/lib/snapshot/verdictSnapshot';
import { readSavedScan, screenerUsesSavedScan } from '@/lib/demo/savedData';

/**
 * Nikkei screener: runs the same analysis as the stock page
 * (lib/analysis/analyzeStock.ts) over the fixed list in NIKKEI_UNIVERSE (the
 * full Nikkei 225), in list order. The only difference: AI research is read
 * from what was saved (never started here), so a scan costs no API budget.
 * About 900 Yahoo requests per scan (4 per stock), 3 stocks at a time; a
 * stock whose fetch fails is retried once after RETRY_DELAY_MS (Yahoo
 * throttles bursts).
 *
 * On the live site the saved scan (data/demo/screener.json) is sent instead,
 * with a `savedAsOf` event first (CALCULATIONS §1.2; SCREENER_SOURCE=live to override).
 */
// A full scan takes 2–3 minutes: the longest run Vercel allows (300 s on the Hobby plan with Fluid compute)
export const maxDuration = 300;

const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const RETRY_DELAY_MS = 2000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function processTicker(ticker: string, name: string, sector: string, market: MarketInputs): Promise<ScreenerResult> {
  const inputs = await fetchStockInputs(ticker);
  const analysis = await analyzeStock(ticker, inputs, market, { research: 'saved', sectorHint: sector });
  await logVerdict(analysis, 'screener');
  return { ...screenerRow(ticker, name, sector, analysis), fields: fieldPresence(inputs) };
}

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        if (screenerUsesSavedScan()) {
          const saved = await readSavedScan();
          if (!saved) {
            send({ done: true, total: 0, fatalError: 'No saved scan available' });
            return;
          }
          const total = saved.results.length;
          send({ savedAsOf: saved.takenAt, total });
          saved.results.forEach((row, i) => send({ ...row, processed: i + 1, total }));
          send({ done: true, total });
          return;
        }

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
              send({ ...failedRow(meta), processed, total });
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
