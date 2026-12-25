import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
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
import { activeScan, startScan, watchScan, type ScanRunner, type ScanUpdate } from '@/lib/screener/liveScan';
import { clientIp, createRateLimit } from '@/lib/rateLimit';

/**
 * Nikkei screener: runs the same analysis as the stock page
 * (lib/analysis/analyzeStock.ts) over the fixed list in NIKKEI_UNIVERSE (the
 * full Nikkei 225), in list order. The only difference: AI research is read
 * from what was saved (never started here), so a scan costs no API budget.
 * About 900 Yahoo requests per scan (4 per stock), 3 stocks at a time; a
 * stock whose fetch fails is retried once after RETRY_DELAY_MS (Yahoo
 * throttles bursts).
 *
 * One live scan at a time per server instance, shared by everyone, and a
 * finished one is replayed for an hour (lib/screener/liveScan.ts); a visitor
 * address may start at most SCAN_STARTS_PER_HOUR new scans (CALCULATIONS §1.2, §1.4).
 * With SCREENER_SOURCE=saved the saved scan (data/demo/screener.json) is sent
 * instead, with a `savedAsOf` event first.
 */
// A full scan takes 2–3 minutes: the longest run Vercel allows (300 s on the Hobby plan with Fluid compute)
export const maxDuration = 300;

const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const RETRY_DELAY_MS = 2000;
const SCAN_STARTS_PER_HOUR = 3;
const starts = createRateLimit({ limit: SCAN_STARTS_PER_HOUR, windowMs: 60 * 60 * 1000 });

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function processTicker(ticker: string, name: string, sector: string, market: MarketInputs): Promise<ScreenerResult> {
  const inputs = await fetchStockInputs(ticker);
  const analysis = await analyzeStock(ticker, inputs, market, { research: 'saved', sectorHint: sector });
  await logVerdict(analysis, 'screener');
  return { ...screenerRow(ticker, name, sector, analysis), fields: fieldPresence(inputs) };
}

/** The live scan: market data once, then the list in batches; stops early when nobody is watching */
const runLiveScan: ScanRunner = async (scan, report) => {
  const [macroData, indexPrices] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
  const market = marketInputs(macroData, indexPrices);
  const total = NIKKEI_UNIVERSE.length;
  let processed = 0;

  for (let i = 0; i < total; i += BATCH_SIZE) {
    if (scan.stopped) {
      return;
    }
    const batch = NIKKEI_UNIVERSE.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.allSettled(
      batch.map(({ ticker, name, sector }) =>
        processTicker(ticker, name, sector, market).catch(async () => {
          await sleep(RETRY_DELAY_MS);
          return processTicker(ticker, name, sector, market);
        })
      )
    );
    batchResults.forEach((r, j) => {
      processed++;
      report({ ...(r.status === 'fulfilled' ? r.value : failedRow(batch[j]!)), processed, total });
    });
    if (i + BATCH_SIZE < total) {
      await sleep(BATCH_DELAY_MS);
    }
  }
};

const encoder = new TextEncoder();
const event = (data: object) => encoder.encode(`data: ${JSON.stringify(data)}\n\n`);
const STREAM_HEADERS = { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' };

export async function GET(request: NextRequest) {
  if (screenerUsesSavedScan()) {
    const saved = await readSavedScan();
    const stream = new ReadableStream({
      start(controller) {
        if (!saved) {
          controller.enqueue(event({ done: true, total: 0, fatalError: 'no_saved_scan' }));
        } else {
          const total = saved.results.length;
          controller.enqueue(event({ savedAsOf: saved.takenAt, total }));
          saved.results.forEach((row, i) => controller.enqueue(event({ ...row, processed: i + 1, total })));
          controller.enqueue(event({ done: true, total }));
        }
        controller.close();
      },
    });
    return new Response(stream, { headers: STREAM_HEADERS });
  }

  let scan = activeScan();
  if (!scan) {
    const allowed = starts.hit(clientIp(request.headers));
    if (!allowed.ok) {
      return NextResponse.json({ code: 'busy' }, { status: 429, headers: { 'Retry-After': String(allowed.retryAfterS) } });
    }
    scan = startScan(runLiveScan, NIKKEI_UNIVERSE.length);
  }
  const shared = scan;

  let unwatch = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const done = (failed: boolean) => {
        controller.enqueue(event(failed ? { done: true, total: shared.total, fatalError: 'stopped' } : { done: true, total: shared.total }));
        controller.close();
      };
      // When this scan started, then the rows so far, then the rest as they come (all in this tick, so none is missed)
      controller.enqueue(event({ scannedAt: shared.startedAt.toISOString(), total: shared.total }));
      shared.rows.forEach((row) => controller.enqueue(event(row)));
      if (shared.failed !== null) {
        done(shared.failed);
        return;
      }
      unwatch = watchScan(shared, (update: ScanUpdate) => {
        try {
          if (update.kind === 'row') {
            controller.enqueue(event(update.row));
          } else {
            unwatch();
            done(update.failed);
          }
        } catch {
          // this visitor has gone; the others keep their stream
          unwatch();
        }
      });
    },
    cancel() {
      // Left the page or pressed Stop; the last one to leave stops the scan
      unwatch();
    },
  });
  return new Response(stream, { headers: STREAM_HEADERS });
}

// Keep the route dynamic (no static caching)
export const dynamic = 'force-dynamic';
