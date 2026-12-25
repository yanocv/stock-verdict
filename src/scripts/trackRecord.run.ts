// @vitest-environment node
/**
 * TOPIX track record report (CALCULATIONS §12):  npm run track-record
 * Judges every cohort by the fixed rules and writes data/track/track-record.md.
 * The Track record page shows the same figures (same code).
 */
import { it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createTrackStore } from '@/lib/db/trackStore';
import { closeDb, scriptDb } from '@/lib/db/instances';
import { fetchAdjustedCloses } from '@/lib/services/adjustedPrices';
import { buildTrackRecord } from '@/lib/track/trackRecord';
import { formatTrackRecord } from '@/lib/track/report';

it('track record', async () => {
  const store = createTrackStore((await scriptDb(true))!);
  const record = await buildTrackRecord(store, fetchAdjustedCloses).finally(closeDb);
  if (record.benchmarkMissing) {
    throw new Error('No prices for the benchmark (1306.T)');
  }
  const dir = path.join(process.cwd(), 'data', 'track');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'track-record.md'), formatTrackRecord([...record.results].reverse(), record.generatedAt));
  console.warn(`Track record: ${record.results.length} cohorts → data/track/track-record.md`);
}, 10 * 60_000);
