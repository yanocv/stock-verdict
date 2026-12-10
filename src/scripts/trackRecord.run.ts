// @vitest-environment node
/**
 * TOPIX track record report (CALCULATIONS §12):  npm run track-record
 * Judges every cohort by the fixed rules and writes data/track/track-record.md.
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openTrackStore } from '@/lib/db/trackStore';
import { DEFAULT_DB_PATH } from '@/lib/db/verdictLog';
import { fetchAdjustedCloses } from '@/lib/services/adjustedPrices';
import { evaluateCohort, TRACK_RULES, type Bar } from '@/lib/track/evaluate';
import { formatTrackRecord } from '@/lib/track/report';

it('track record', async () => {
  const store = openTrackStore(process.env.KABUCHECK_DB_PATH || DEFAULT_DB_PATH);
  const cohorts = store.cohorts();
  store.close();
  const earliest = cohorts.map((c) => c.runAt).sort()[0];
  const from = new Date(Date.parse(earliest ?? new Date().toISOString()) - 40 * 86_400_000);
  const tickers = [...new Set(cohorts.flatMap((c) => c.tickers))];
  const bars: Record<string, Bar[]> = {};
  for (const t of tickers) {
    bars[t] = await fetchAdjustedCloses(t, from);
  }
  const benchmark = await fetchAdjustedCloses(TRACK_RULES.benchmark, from);
  if (benchmark.length === 0) {
    throw new Error(`No prices for the benchmark ${TRACK_RULES.benchmark}`);
  }
  const results = cohorts.map((c) => evaluateCohort(c, bars, benchmark));
  const dir = path.join(process.cwd(), 'data', 'track');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'track-record.md'), formatTrackRecord(results, new Date().toISOString()));
  console.warn(`Track record: ${cohorts.length} cohorts → data/track/track-record.md`);
}, 10 * 60_000);
