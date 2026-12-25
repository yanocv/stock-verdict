// @vitest-environment node
/**
 * Saved demo data (CALCULATIONS §1.2):
 *
 *   npm run demo-snapshot
 *
 * Runs the screener's analysis over the Nikkei 225 (AI research only as saved,
 * no API cost, nothing written to the verdict log) and writes, for committing:
 *
 * - `data/demo/screener.json`: the full scan, shown by the live site's screener
 * - `data/demo/stocks/<ticker>.json`: the full analysis of DEMO_TICKERS, used
 *   by the live site when Yahoo fails or is too slow
 *
 * `DEMO_ONLY=7011.T npm run demo-snapshot` analyses only the named stocks
 * (comma-separated) and writes only their files: no scan, `screener.json`
 * and the other stocks are left as they are.
 *
 * Needs the database (saved annual reports feed the verdict, as on the stock
 * page); without it the run stops before writing anything. `DEMO_NO_DB=1`
 * saves without it on purpose.
 *
 * Nothing is written when more than 10% of the stocks fail (a Yahoo outage
 * must not replace good saved data). About 2–3 minutes. Run from the path
 * with an uppercase drive letter on Windows (CLAUDE.md).
 */
import { afterAll, it } from 'vitest';
import { closeDb, scriptDb } from '@/lib/db/instances';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fetchMacroData } from '@/lib/services/macroService';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { analyzeStock, fetchIndexPrices, fetchStockInputs, marketInputs, type MarketInputs, type StockAnalysis } from '@/lib/analysis/analyzeStock';
import { failedRow, screenerRow, type ScreenerResult } from '@/lib/screener/screenerRow';
import { DEMO_DIR, DEMO_TICKERS, demoStockFile, type SavedScan, type SavedStock } from '@/lib/demo/savedData';

const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const RETRY_DELAY_MS = 2000;
const MAX_FAILED_SHARE = 0.1;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function analyze(ticker: string, sector: string, market: MarketInputs): Promise<StockAnalysis> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await analyzeStock(ticker, await fetchStockInputs(ticker), market, { research: 'saved', sectorHint: sector });
    } catch (err) {
      if (attempt >= 1) {throw err;}
      await sleep(RETRY_DELAY_MS);
    }
  }
}

function writeStock(ticker: string, analysis: StockAnalysis, savedAt: string) {
  const saved: SavedStock = { savedAt, analysis };
  writeFileSync(path.join(DEMO_DIR, 'stocks', demoStockFile(ticker)!), `${JSON.stringify(saved)}\n`);
}

afterAll(closeDb);

it('demo snapshot', async () => {
  // Saved EDINET filings and the SEC cache feed the verdict (CALCULATIONS §2.3.1), as on the stock page.
  // Committed demo data saved without them would carry verdicts the stock page doesn't give, so it is required
  await scriptDb(process.env.DEMO_NO_DB !== '1');
  const [macroData, indexPrices] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
  const market = marketInputs(macroData, indexPrices);

  const only = (process.env.DEMO_ONLY ?? '').split(',').map((t) => t.trim().toUpperCase()).filter(Boolean);
  if (only.length > 0) {
    const sectorOf = new Map(NIKKEI_UNIVERSE.map((u) => [u.ticker, u.sector]));
    const takenAt = new Date().toISOString();
    mkdirSync(path.join(DEMO_DIR, 'stocks'), { recursive: true });
    for (const ticker of only) {
      if (!demoStockFile(ticker)) {throw new Error(`Not a ticker: ${ticker}`);}
      writeStock(ticker, await analyze(ticker, sectorOf.get(ticker) ?? '', market), takenAt);
    }
    console.warn(`Demo data saved ${takenAt}: ${only.join(', ')} only`);
    return;
  }

  const wanted = new Set<string>(DEMO_TICKERS);
  const full = new Map<string, StockAnalysis>();
  const results: ScreenerResult[] = [];

  for (let i = 0; i < NIKKEI_UNIVERSE.length; i += BATCH_SIZE) {
    const batch = NIKKEI_UNIVERSE.slice(i, i + BATCH_SIZE);
    const rows = await Promise.all(
      batch.map(async (u) => {
        try {
          const analysis = await analyze(u.ticker, u.sector, market);
          if (wanted.has(u.ticker)) {full.set(u.ticker, analysis);}
          return screenerRow(u.ticker, u.name, u.sector, analysis);
        } catch {
          return failedRow(u);
        }
      })
    );
    results.push(...rows);
    if (i + BATCH_SIZE < NIKKEI_UNIVERSE.length) {await sleep(BATCH_DELAY_MS);}
  }
  // Demo stocks outside the Nikkei list (e.g. AAPL)
  for (const ticker of DEMO_TICKERS) {
    if (!full.has(ticker)) {full.set(ticker, await analyze(ticker, '', market));}
  }

  const failed = results.filter((r) => r.error).length;
  if (failed > results.length * MAX_FAILED_SHARE) {
    throw new Error(`${failed} of ${results.length} stocks failed: saved demo data left unchanged`);
  }

  const takenAt = new Date().toISOString();
  mkdirSync(path.join(DEMO_DIR, 'stocks'), { recursive: true });
  const scan: SavedScan = { takenAt, results };
  writeFileSync(path.join(DEMO_DIR, 'screener.json'), `${JSON.stringify(scan, null, 1)}\n`);
  for (const [ticker, analysis] of full) {writeStock(ticker, analysis, takenAt);}
  console.warn(`Demo data saved ${takenAt}: ${results.length} stocks (${failed} failed), ${full.size} full analyses`);
}, 30 * 60_000);
