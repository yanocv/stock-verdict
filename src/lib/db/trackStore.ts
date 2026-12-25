import type { CohortInput } from '@/lib/track/evaluate';
import { num, numOrNull, type Db } from './client';

export interface NewCohort {
  /** YYYY-MM, Tokyo time */
  month: string;
  runAt: string;
  engineVersionId: number | null;
  /** Pilot cohorts are shown but never counted */
  pilot: boolean;
  /** Tickers the screener covered (the fixed universe, saved with each run) */
  universe: string[];
  members: { ticker: string; verdictId: number | null; signalPrice: number }[];
}

/** Monthly cohorts of screener BUYs for the TOPIX track record (CALCULATIONS §12). */
export interface TrackStore {
  /** Saves a cohort; refuses a second counted cohort in the same month */
  saveCohort(c: NewCohort): Promise<number>;
  /** True when a counted (non-pilot) cohort exists for the month */
  hasCohort(month: string): Promise<boolean>;
  cohorts(): Promise<CohortInput[]>;
}

export function createTrackStore(db: Db): TrackStore {
  const hasMonth = async (q: Db, month: string) =>
    (await q.query('SELECT 1 FROM track_cohorts WHERE month = $1 AND pilot = 0', [month])).length > 0;

  return {
    async saveCohort(c) {
      if (!/^\d{4}-\d{2}$/.test(c.month)) {
        throw new Error('month must be YYYY-MM');
      }
      if (!c.pilot && (await hasMonth(db, c.month))) {
        throw new Error(`a cohort for ${c.month} already exists (one per month; the first run counts)`);
      }
      return db.transaction(async (tx) => {
        const rows = await tx.query<{ id: unknown }>(
          'INSERT INTO track_cohorts (month, run_at, engine_version_id, pilot, universe_json) VALUES ($1, $2, $3, $4, $5) RETURNING id',
          [c.month, c.runAt, c.engineVersionId, c.pilot ? 1 : 0, JSON.stringify(c.universe)]
        );
        const id = num(rows[0]?.id);
        for (const m of c.members) {
          await tx.query('INSERT INTO track_members (cohort_id, ticker, verdict_id, signal_price) VALUES ($1, $2, $3, $4)', [
            id, m.ticker, m.verdictId, m.signalPrice,
          ]);
        }
        return id;
      });
    },
    async hasCohort(month) {
      return hasMonth(db, month);
    },
    async cohorts() {
      const rows = await db.query<{ id: unknown; month: string; run_at: string; engine_version_id: unknown; pilot: unknown }>(
        'SELECT * FROM track_cohorts ORDER BY run_at, id'
      );
      const members = await db.query<{ cohort_id: unknown; ticker: string }>('SELECT cohort_id, ticker FROM track_members ORDER BY id');
      return rows.map((r) => ({
        id: num(r.id),
        month: r.month,
        runAt: r.run_at,
        pilot: num(r.pilot) === 1,
        engineVersionId: numOrNull(r.engine_version_id),
        tickers: members.filter((m) => num(m.cohort_id) === num(r.id)).map((m) => m.ticker),
      }));
    },
  };
}
