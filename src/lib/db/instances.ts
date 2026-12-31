import 'server-only';
import { APP_QUERY_TIMEOUT_MS, loadDatabaseUrl, openDatabase, type Db } from './client';
import { createVerdictLog, type VerdictLog } from './verdictLog';
import { createResearchStore, type ResearchStore } from './researchStore';
import { createPortfolioStore, type PortfolioStore } from './portfolioStore';
import { createTrackStore, type TrackStore } from './trackStore';
import { createEdinetStore, type EdinetStore } from './edinetStore';
import { createSecStore, type SecStore } from './secStore';
import { createMarketValueStore, type MarketValueStore } from './marketValueStore';

/** After a failed connection, requests go on without a database for this long, then the next one tries again. */
export const DB_RETRY_MS = 30_000;

/**
 * Opens the database on first use and shares it. A failure is not remembered
 * forever: for DB_RETRY_MS every caller gets null at once (no waiting on a
 * database that is down), then the next call tries again. So a network blip,
 * or Neon waking a suspended database, never leaves a server without one.
 */
export function createDbGetter(
  open: (url: string) => Promise<Db>,
  env: () => string | undefined = () => process.env.DATABASE_URL,
  now: () => number = Date.now
) {
  let db: Promise<Db | null> | undefined;
  let failedAt: number | null = null;
  return {
    get(): Promise<Db | null> {
      if (failedAt !== null && now() - failedAt >= DB_RETRY_MS) {
        db = undefined;
        failedAt = null;
      }
      if (db === undefined) {
        const url = env();
        db = url
          ? open(url).catch((err: unknown) => {
              console.error(`[db] database unavailable, retrying in ${DB_RETRY_MS / 1000} s:`, err);
              failedAt = now();
              return null;
            })
          : Promise.resolve(null);
      }
      return db;
    },
    async close(): Promise<void> {
      const d = await db;
      db = undefined;
      failedAt = null;
      await d?.close();
    },
  };
}

/**
 * Shared database handles for the API routes, opened on first use from
 * DATABASE_URL (Docker Postgres locally, Neon on the live site). Null when
 * DATABASE_URL isn't set or the database can't be reached: the app then works
 * without logging or cached research instead of failing. One query waits at
 * most APP_QUERY_TIMEOUT_MS. The tables are created and upgraded on the first
 * open unless DATABASE_SCHEMA_ON_START=false: then `npm run db:schema` does it
 * with the owner's login, and the app's login only reads and writes rows
 * (DATABASE.md §5).
 */
const shared = createDbGetter((url) =>
  openDatabase(url, { queryTimeoutMs: APP_QUERY_TIMEOUT_MS, schema: process.env.DATABASE_SCHEMA_ON_START !== 'false' })
);

/** The shared connection pool, or null (no DATABASE_URL, or it can't be reached right now). */
export const getDb = (): Promise<Db | null> => shared.get();

const withDb = async <T>(make: (d: Db) => T, enabled = true): Promise<T | null> => {
  if (!enabled) {return null;}
  const d = await getDb();
  return d ? make(d) : null;
};

export const getVerdictLog = (): Promise<VerdictLog | null> =>
  withDb(createVerdictLog, process.env.VERDICT_LOG_ENABLED !== 'false');

export const getResearchStore = (): Promise<ResearchStore | null> => withDb(createResearchStore);

/** The portfolio of one member (`userId`), or of the local workspace when null (CALCULATIONS §14). */
export const getPortfolioStore = (userId: string | null = null): Promise<PortfolioStore | null> =>
  withDb((d) => createPortfolioStore(d, undefined, userId));

export const getTrackStore = (): Promise<TrackStore | null> => withDb(createTrackStore);

/** Saved EDINET filings (read only by the analysis: official figures replace Yahoo's, CALCULATIONS §2.3.1) */
export const getEdinetStore = (): Promise<EdinetStore | null> =>
  withDb(createEdinetStore, process.env.EDINET_CORRECTIONS !== 'false');

/** Cached SEC figures for US stocks (CALCULATIONS §2.4); off with EDINET_CORRECTIONS=false like the Japanese ones */
export const getSecStore = (): Promise<SecStore | null> =>
  withDb(createSecStore, process.env.EDINET_CORRECTIONS !== 'false' && process.env.SEC_CORRECTIONS !== 'false');

/** Market values saved by day (the JGB yield), for when their source can't be read (CALCULATIONS §1.1) */
export const getMarketValueStore = (): Promise<MarketValueStore | null> => withDb(createMarketValueStore);

/** Ends the shared pool (scripts call it when done, so the process can exit). */
export const closeDb = (): Promise<void> => shared.close();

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
