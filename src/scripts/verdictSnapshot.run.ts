// @vitest-environment node
/**
 * Verdict snapshot runner (ENGINE_SPEC §10.3 step 5t, CALCULATIONS §10).
 *
 *   npm run snapshot
 *
 * Runs the full analysis (the same as the stock page and the screener, AI
 * research read from what was saved, so no API cost) over the Nikkei 225,
 * writes `data/snapshots/<time>.json` and compares it with the latest full
 * snapshot in `data/snapshots/comparison.md`. Nothing is written to the
 * verdict log. Options (environment variables):
 *
 * - `SNAPSHOT_TICKERS=1808.T,1928.T` — only these stocks (quick check; the
 *   comparison covers only them and goes to `comparison-partial.md`; partial
 *   snapshots are never the base of a later run)
 * - `SNAPSHOT_BASE=<file name>` — compare with this snapshot instead of the latest full one
 * - `SNAPSHOT_SPLIT=1` — also judge every stock with the split model (ENGINE_SPEC
 *   §10.3 step 7, `split.enabled`) on the same inputs and write
 *   `split-comparison.md`; the snapshot itself stays on today's model
 *
 * Run from the path with an uppercase drive letter on Windows (CLAUDE.md).
 * Uses vitest only to get the `@/` imports; it is not part of `npm run test:run`.
 */
import { afterAll, it } from 'vitest';
import { closeDb, scriptDb } from '@/lib/db/instances';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fetchMacroData } from '@/lib/services/macroService';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { analyzeStock, fetchIndexPrices, fetchStockInputs, marketInputs, type MarketInputs } from '@/lib/analysis/analyzeStock';
import {
  checkOfficialFigures, compareSnapshots, coverageAlerts, errorRow, fieldPresence, formatComparison, formatCoverage,
  comparisonFile, formatCoverageAlerts, formatOfficialChecks, formatSources, formatSplitComparison, pickBaseSnapshot, toSnapshotRow,
  type OfficialCheck, type Snapshot, type SnapshotRow, type SplitPair,
} from '@/lib/snapshot/verdictSnapshot';
import { HAND_CHECKED } from '@/lib/formulas/handChecked.fixtures';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

const DIR = path.join(process.cwd(), 'data', 'snapshots');
// Same pacing as the screener (Yahoo throttles bursts)
const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const RETRY_DELAY_MS = 2000;

const SPLIT = process.env.SNAPSHOT_SPLIT === '1';
const SPLIT_PARAMS = { ...DEFAULT_ENGINE_PARAMS, split: { ...DEFAULT_ENGINE_PARAMS.split, enabled: true } };
const splitPairs: SplitPair[] = [];
// Stocks whose verdict used a saved annual report (the five-year record), for the report header
let withFiling = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function analyzeOne(ticker: string, name: string, sector: string, market: MarketInputs): Promise<SnapshotRow> {
  for (let attempt = 0; ; attempt++) {
    try {
      const inputs = await fetchStockInputs(ticker);
      const analysis = await analyzeStock(ticker, inputs, market, { research: 'saved', sectorHint: sector });
      if (analysis.durability) {withFiling++;}
      if (SPLIT) {
        const split = await analyzeStock(ticker, inputs, market, { research: 'saved', sectorHint: sector, engineParams: SPLIT_PARAMS });
        splitPairs.push({ ticker, name: analysis.overview.name ?? name, off: analysis.verdict, on: split.verdict });
      }
      return { ...toSnapshotRow(ticker, analysis), fields: fieldPresence(inputs) };
    } catch (err) {
      if (attempt >= 1) {return errorRow(ticker, name, err);}
      await sleep(RETRY_DELAY_MS);
    }
  }
}

function previousSnapshot(exclude: string): { file: string; snapshot: Snapshot } | null {
  if (!existsSync(DIR)) {return null;}
  const wanted = process.env.SNAPSHOT_BASE;
  const file = pickBaseSnapshot(readdirSync(DIR), exclude, wanted);
  if (!file) {return null;}
  return { file, snapshot: JSON.parse(readFileSync(path.join(DIR, file), 'utf-8')) as Snapshot };
}

afterAll(closeDb);

it('verdict snapshot', async () => {
  // Saved EDINET filings and the SEC cache feed the verdict (CALCULATIONS §2.3.1), as on the stock page
  // vitest hides console warnings, so the report itself says whether the database was there
  const database = (await scriptDb(false)) !== null;
  const only = process.env.SNAPSHOT_TICKERS?.split(',').map((t) => t.trim()).filter(Boolean);
  const universe = only?.length
    ? only.map((t) => NIKKEI_UNIVERSE.find((u) => u.ticker === t) ?? { ticker: t, name: t, sector: '' })
    : NIKKEI_UNIVERSE;

  const [macroData, indexPrices] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
  const market = marketInputs(macroData, indexPrices);
  const rows: SnapshotRow[] = [];
  for (let i = 0; i < universe.length; i += BATCH_SIZE) {
    const batch = universe.slice(i, i + BATCH_SIZE);
    rows.push(...(await Promise.all(batch.map((u) => analyzeOne(u.ticker, u.name, u.sector, market)))));
    if (i + BATCH_SIZE < universe.length) {await sleep(BATCH_DELAY_MS);}
  }

  const takenAt = new Date().toISOString();
  const jgbTenYear = macroData.jgbTenYearYield != null && macroData.jgbTenYearYieldDate
    ? { date: macroData.jgbTenYearYieldDate, value: macroData.jgbTenYearYield }
    : null;
  const snapshot: Snapshot = { takenAt, rows, sources: { database, filings: withFiling, jgbTenYear } };
  mkdirSync(DIR, { recursive: true });
  const file = `${takenAt.replace(/[:.]/g, '-')}${only?.length ? '-partial' : ''}.json`;
  writeFileSync(path.join(DIR, file), JSON.stringify(snapshot, null, 1));

  const prev = previousSnapshot(file);
  // A partial run is compared only on the stocks it covered
  const tickers = new Set(rows.map((r) => r.ticker));
  const base: Snapshot | null = prev
    ? only?.length ? { ...prev.snapshot, rows: prev.snapshot.rows.filter((r) => tickers.has(r.ticker)) } : prev.snapshot
    : null;
  // Missing-field alerts go first: a broken source explains many changes at once (step 5aa)
  const alerts = formatSources(snapshot.sources, prev?.snapshot.sources) + formatCoverageAlerts(coverageAlerts(base, snapshot));
  let report: string;
  if (prev && base) {
    report = `Snapshot ${file} compared with ${prev.file}\n\n${alerts}` + formatComparison(base, snapshot, compareSnapshots(base, snapshot));
  } else {
    report = `Snapshot ${file}: first snapshot, nothing to compare with.\n\n${alerts}`;
  }
  report += `\n${formatCoverage(base, snapshot)}`;
  // Yahoo's raw figures vs the companies' own published ones (step 5w)
  if (!only?.length) {
    const official: OfficialCheck[] = [];
    for (const c of HAND_CHECKED) {
      try {
        official.push(...checkOfficialFigures(c, (await fetchStockInputs(c.ticker)).financialHistory));
      } catch {
        // a failed fetch shows up as missing Yahoo figures
        official.push(...checkOfficialFigures(c, null));
      }
    }
    report += `\n${formatOfficialChecks(official)}`;
  }
  const errors = rows.filter((r) => r.error);
  if (errors.length) {report += `\n## Failed (${errors.length})\n\n${errors.map((r) => `- ${r.ticker}: ${r.error}`).join('\n')}\n`;}
  writeFileSync(path.join(DIR, comparisonFile(Boolean(only?.length))), report);
  if (SPLIT) {
    splitPairs.sort((a, b) => a.ticker.localeCompare(b.ticker));
    writeFileSync(path.join(DIR, only?.length ? 'split-comparison-partial.md' : 'split-comparison.md'), formatSplitComparison(splitPairs, takenAt, snapshot.sources));
  }
}, 30 * 60_000);
