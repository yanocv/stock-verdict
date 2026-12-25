import type { TrackStore } from '@/lib/db/trackStore';
import { evaluateCohort, summarize, TRACK_RULES, type Bar, type CohortResult, type TrackSummary } from './evaluate';

export interface TrackRecord {
  generatedAt: string;
  summary: TrackSummary;
  /** Per engine version, when counted cohorts span more than one */
  perVersion: { engineVersionId: number | null; summary: TrackSummary }[];
  /** Newest first */
  results: CohortResult[];
  benchmarkMissing: boolean;
}

/**
 * Judges every saved cohort with live adjusted closes (CALCULATIONS §12).
 * Shared by `npm run track-record` and the Track record page.
 */
export async function buildTrackRecord(
  store: TrackStore,
  fetchBars: (ticker: string, from: Date) => Promise<Bar[]>,
  now: Date = new Date()
): Promise<TrackRecord> {
  const cohorts = await store.cohorts();
  const earliest = cohorts.map((c) => c.runAt).sort()[0] ?? now.toISOString();
  const from = new Date(Date.parse(earliest) - 40 * 86_400_000);
  const tickers = [...new Set(cohorts.flatMap((c) => c.tickers))];
  const [benchmark, ...stockBars] = await Promise.all([TRACK_RULES.benchmark, ...tickers].map((t) => fetchBars(t, from)));
  const bars = Object.fromEntries(tickers.map((t, i) => [t, stockBars[i] ?? []]));
  const results = cohorts.map((c) => evaluateCohort(c, bars, benchmark ?? []));
  const counted = results.filter((r) => !r.cohort.pilot && r.onSchedule);
  const versions = [...new Set(counted.map((r) => r.cohort.engineVersionId))];
  return {
    generatedAt: now.toISOString(),
    summary: summarize(results),
    perVersion: versions.length > 1
      ? versions.map((v) => ({ engineVersionId: v, summary: summarize(results.filter((r) => r.cohort.engineVersionId === v)) }))
      : [],
    results: [...results].reverse(),
    benchmarkMissing: (benchmark ?? []).length === 0,
  };
}
