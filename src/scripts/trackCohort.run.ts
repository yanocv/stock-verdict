// @vitest-environment node
/**
 * Monthly cohort for the TOPIX track record (ENGINE_SPEC §10.5, CALCULATIONS §12).
 *
 *   npm run cohort                      # on the first trading day of the month
 *   COHORT_PILOT=1 npm run cohort       # any day: a pilot cohort, shown but never counted
 *
 * Runs the screener analysis (same as /api/screener: saved AI research only,
 * no API cost) over the Nikkei 225, logs every verdict (source = screener),
 * and saves that month's BUYs as a cohort. One counted cohort per month: the
 * first run counts. Run from the path with an uppercase drive letter on Windows.
 */
import { it } from 'vitest';
import { fetchMacroData } from '@/lib/services/macroService';
import { NIKKEI_UNIVERSE } from '@/lib/screener/nikkeiUniverse';
import { analyzeStock, fetchIndexPrices, fetchStockInputs, logVerdict, marketInputs, type MarketInputs } from '@/lib/analysis/analyzeStock';
import { closeDb, getVerdictLog, scriptDb } from '@/lib/db/instances';
import { createTrackStore } from '@/lib/db/trackStore';
import { tokyoDate } from '@/lib/track/evaluate';

const BATCH_SIZE = 3;
const BATCH_DELAY_MS = 450;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function analyzeOne(ticker: string, sector: string, market: MarketInputs) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const analysis = await analyzeStock(ticker, await fetchStockInputs(ticker), market, { research: 'saved', sectorHint: sector });
      return { ticker, analysis, verdictId: await logVerdict(analysis, 'screener') };
    } catch {
      await sleep(2000);
    }
  }
  return { ticker, analysis: null, verdictId: null };
}

it('track-record cohort', async () => {
  const pilot = process.env.COHORT_PILOT === '1';
  const runAt = new Date().toISOString();
  const month = tokyoDate(runAt).slice(0, 7);
  const store = createTrackStore((await scriptDb(true))!);
  if (!pilot && (await store.hasCohort(month))) {
    throw new Error(`A cohort for ${month} already exists; the first run of the month counts. Use COHORT_PILOT=1 for a pilot.`);
  }
  const log = await getVerdictLog();
  if (!log) {
    throw new Error('The verdict log is unavailable; a cohort needs its verdicts logged.');
  }

  const [macroData, indexPrices] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
  const market = marketInputs(macroData, indexPrices);
  const results = [];
  for (let i = 0; i < NIKKEI_UNIVERSE.length; i += BATCH_SIZE) {
    const batch = NIKKEI_UNIVERSE.slice(i, i + BATCH_SIZE);
    results.push(...(await Promise.all(batch.map((u) => analyzeOne(u.ticker, u.sector, market)))));
    if (i + BATCH_SIZE < NIKKEI_UNIVERSE.length) {await sleep(BATCH_DELAY_MS);}
  }

  const buys = results.filter((r) => r.analysis?.verdict.recommendation === 'BUY');
  const anyVerdict = results.find((r) => r.verdictId !== null);
  const engineVersionId = anyVerdict ? (await log.latest(anyVerdict.ticker, 'screener'))?.engineVersionId ?? null : null;
  const id = await store.saveCohort({
    month,
    runAt,
    engineVersionId,
    pilot,
    universe: NIKKEI_UNIVERSE.map((u) => u.ticker),
    members: buys.map((b) => ({ ticker: b.ticker, verdictId: b.verdictId, signalPrice: b.analysis!.decisionPrice.price })),
  });
  const failed = results.filter((r) => !r.analysis).map((r) => r.ticker);
  // The yield behind every Japanese fair value: the day's, or the last saved one (CALCULATIONS §1.1)
  const jgb = macroData.jgbTenYearYield != null ? `${macroData.jgbTenYearYield}% (${macroData.jgbTenYearYieldDate ?? 'no date'})` : 'not read, the fixed rate';
  console.warn(`Cohort ${id} for ${month}${pilot ? ' (pilot)' : ''}: ${buys.length} BUYs: ${buys.map((b) => b.ticker).join(', ') || 'none'}${failed.length ? `; failed: ${failed.join(', ')}` : ''}; JGB 10-year yield ${jgb}`);
  await closeDb();
}, 30 * 60_000);
