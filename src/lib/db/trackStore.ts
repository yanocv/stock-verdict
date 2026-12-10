import type { CohortInput } from '@/lib/track/evaluate';
import { openDatabase, DEFAULT_DB_PATH } from './verdictLog';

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
  saveCohort(c: NewCohort): number;
  /** True when a counted (non-pilot) cohort exists for the month */
  hasCohort(month: string): boolean;
  cohorts(): CohortInput[];
  close(): void;
}

export function openTrackStore(path: string = DEFAULT_DB_PATH): TrackStore {
  const db = openDatabase(path);
  const insertCohort = db.prepare(
    'INSERT INTO track_cohorts (month, run_at, engine_version_id, pilot, universe_json) VALUES (?, ?, ?, ?, ?)'
  );
  const insertMember = db.prepare('INSERT INTO track_members (cohort_id, ticker, verdict_id, signal_price) VALUES (?, ?, ?, ?)');
  const hasMonth = db.prepare('SELECT 1 FROM track_cohorts WHERE month = ? AND pilot = 0');
  const allCohorts = db.prepare('SELECT * FROM track_cohorts ORDER BY run_at, id');
  const membersOf = db.prepare('SELECT ticker FROM track_members WHERE cohort_id = ? ORDER BY id');

  return {
    saveCohort(c) {
      if (!/^\d{4}-\d{2}$/.test(c.month)) {
        throw new Error('month must be YYYY-MM');
      }
      if (!c.pilot && hasMonth.get(c.month)) {
        throw new Error(`a cohort for ${c.month} already exists (one per month; the first run counts)`);
      }
      db.exec('BEGIN');
      try {
        const id = Number(insertCohort.run(c.month, c.runAt, c.engineVersionId, c.pilot ? 1 : 0, JSON.stringify(c.universe)).lastInsertRowid);
        for (const m of c.members) {
          insertMember.run(id, m.ticker, m.verdictId, m.signalPrice);
        }
        db.exec('COMMIT');
        return id;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    hasCohort(month) {
      return Boolean(hasMonth.get(month));
    },
    cohorts() {
      const rows = allCohorts.all() as { id: number; month: string; run_at: string; engine_version_id: number | null; pilot: number }[];
      return rows.map((r) => ({
        id: r.id,
        month: r.month,
        runAt: r.run_at,
        pilot: r.pilot === 1,
        engineVersionId: r.engine_version_id,
        tickers: (membersOf.all(r.id) as { ticker: string }[]).map((m) => m.ticker),
      }));
    },
    close() {
      db.close();
    },
  };
}
