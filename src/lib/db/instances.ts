import { loadDatabaseUrl, openDatabase, type Db } from './client';
import { createVerdictLog, type VerdictLog } from './verdictLog';
import { createResearchStore, type ResearchStore } from './researchStore';
import { createPortfolioStore, type PortfolioStore } from './portfolioStore';
import { createTrackStore, type TrackStore } from './trackStore';
import { createEdinetStore, type EdinetStore } from './edinetStore';
import { createSecStore, type SecStore } from './secStore';

/**
 * Shared database handles for the API routes, opened on first use from
 * DATABASE_URL (Docker Postgres locally, Neon on the live site). Null when
 * DATABASE_URL isn't set or the database can't be reached: the app then works
 * without logging or cached research instead of failing.
 */
let db: Promise<Db | null> | undefined;

/** The shared connection pool, or null (no DATABASE_URL, or it can't be reached). */
export function getDb(): Promise<Db | null> {
  if (db === undefined) {
    const url = process.env.DATABASE_URL;
    db = url
      ? openDatabase(url).catch((err: unknown) => {
          console.error('[db] database unavailable:', err);
          return null;
        })
      : Promise.resolve(null);
  }
  return db;
}

const withDb = async <T>(make: (d: Db) => T, enabled = true): Promise<T | null> => {
  if (!enabled) {return null;}
  const d = await getDb();
  return d ? make(d) : null;
};

export const getVerdictLog = (): Promise<VerdictLog | null> =>
  withDb(createVerdictLog, process.env.VERDICT_LOG_ENABLED !== 'false');

export const getResearchStore = (): Promise<ResearchStore | null> => withDb(createResearchStore);

export const getPortfolioStore = (): Promise<PortfolioStore | null> => withDb(createPortfolioStore);

export const getTrackStore = (): Promise<TrackStore | null> => withDb(createTrackStore);

/** Saved EDINET filings (read only by the analysis: official figures replace Yahoo's, CALCULATIONS §2.3.1) */
export const getEdinetStore = (): Promise<EdinetStore | null> =>
  withDb(createEdinetStore, process.env.EDINET_CORRECTIONS !== 'false');

/** Cached SEC figures for US stocks (CALCULATIONS §2.4); off with EDINET_CORRECTIONS=false like the Japanese ones */
export const getSecStore = (): Promise<SecStore | null> =>
  withDb(createSecStore, process.env.EDINET_CORRECTIONS !== 'false' && process.env.SEC_CORRECTIONS !== 'false');

/** Ends the shared pool (scripts call it when done, so the process can exit). */
export async function closeDb(): Promise<void> {
  const d = await db;
  db = undefined;
  await d?.close();
}

/**
 * For scripts (run under vitest, which doesn't load .env.local): reads
 * DATABASE_URL from .env.local and opens the shared pool. With `required`,
 * throws when there is no database; otherwise warns and returns null.
 */
export async function scriptDb(required: boolean): Promise<Db | null> {
  loadDatabaseUrl();
  const d = await getDb();
  if (!d) {
    const msg = 'No database: set DATABASE_URL in .env.local and start Postgres with `npm run db:up` (docs/DATABASE.md).';
    if (required) {throw new Error(msg);}
    console.warn(`${msg} Continuing without saved filings, research or the verdict log.`);
  }
  return d;
}
