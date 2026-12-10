// @vitest-environment node
/**
 * Price-only backtest (CALCULATIONS §13):  npm run backtest
 * Six years of adjusted closes for today's Nikkei 225 and 1306.T (Yahoo,
 * ~3 minutes), monthly cohorts per price signal judged by the fixed TOPIX
 * rules → data/backtest/price-signals.md. Changes no verdict.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fetchAdjustedCloses } from '@/lib/services/adjustedPrices';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { TRACK_RULES, addMonths, type Bar } from '@/lib/track/evaluate';
import { runPriceBacktest, compareStops } from '@/lib/backtest/priceSignals';
import { formatBacktest, formatStopComparison } from '@/lib/backtest/report';

/** Years of prices fetched; the first 11 months only warm up the 200-day average and momentum. */
const YEARS = 6;

it('price-only backtest', async () => {
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear() - YEARS, now.getUTCMonth(), 1));
  const benchmark = await fetchAdjustedCloses(TRACK_RULES.benchmark, from, now);
  if (benchmark.length === 0) {
    throw new Error(`No prices for the benchmark (${TRACK_RULES.benchmark})`);
  }
  const bars: Record<string, Bar[]> = {};
  const tickers = NIKKEI_UNIVERSE.map((u) => u.ticker);
  for (let i = 0; i < tickers.length; i += 5) {
    const batch = tickers.slice(i, i + 5);
    const got = await Promise.all(batch.map((t) => fetchAdjustedCloses(t, from, now)));
    batch.forEach((t, j) => {
      if (got[j]!.length > 0) {
        bars[t] = got[j]!;
      }
    });
    await new Promise((r) => setTimeout(r, 300));
  }
  const fromMonth = addMonths(benchmark[0]!.date, 11).slice(0, 7);
  const results = runPriceBacktest(bars, benchmark, fromMonth);
  const dir = path.join(process.cwd(), 'data', 'backtest');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, 'price-signals.md'),
    formatBacktest(results, { runAt: now.toISOString(), fromMonth, universe: tickers.length, priced: Object.keys(bars).length, lastDate: benchmark.at(-1)!.date }) +
      '\n' +
      formatStopComparison(compareStops(bars, benchmark, fromMonth))
  );
  console.warn(`Backtest: ${results.length} signals, ${Object.keys(bars).length} stocks → data/backtest/price-signals.md`);
}, 30 * 60_000);
