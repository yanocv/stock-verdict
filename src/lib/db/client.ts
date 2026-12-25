import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { applySchema } from './schema';

/** A value bound to a `$n` placeholder. */
export type SqlValue = string | number | boolean | null;

/**
 * The few calls the stores need, so the same store code runs on `pg`
 * (Docker locally, Neon on the live site) and on PGlite (tests).
 */
export interface Db {
  /** Runs one statement with `$1, $2, …` placeholders; returns the rows */
  query<T = Record<string, unknown>>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  /** Runs several statements without parameters (schema) */
  exec(sql: string): Promise<void>;
  /** Runs `fn` in one transaction: committed when it resolves, rolled back when it throws */
  transaction<R>(fn: (tx: Db) => Promise<R>): Promise<R>;
  close(): Promise<void>;
}

interface PgLike {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

/**
 * Wraps one `pg` client or pool connection (no nested transactions). A
 * ROLLBACK that fails leaves the connection in an unknown state: it is
 * reported to `onBroken` (the pool then closes that connection instead of
 * lending it out again), and the error that started it is the one thrown.
 */
export const fromPgClient = (c: PgLike, close: () => Promise<void>, onBroken: (err: Error) => void = () => {}): Db => {
  const db: Db = {
    async query<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await c.query(sql, [...params])).rows as T[];
    },
    async exec(sql) {
      await c.query(sql);
    },
    async transaction(fn) {
      await c.query('BEGIN');
      try {
        const result = await fn(db);
        await c.query('COMMIT');
        return result;
      } catch (err) {
        await c.query('ROLLBACK').catch((rollbackErr: unknown) => {
          onBroken(rollbackErr instanceof Error ? rollbackErr : new Error(String(rollbackErr)));
        });
        throw err;
      }
    },
    close,
  };
  return db;
};

/**
 * Pool settings for a connection string, so Neon's string can be pasted as
 * it is (`?sslmode=require&channel_binding=require`). `pg` 8 already treats
 * `require` as `verify-full` (encrypted, certificate and host checked) but
 * warns that `pg` 9 will weaken it; asking for `verify-full` keeps today's
 * check after an upgrade. `channel_binding` isn't read from the string by
 * `pg`, so it is passed as its own option.
 */
export function poolConfig(url: string, { queryTimeoutMs }: { queryTimeoutMs?: number } = {}) {
  const u = new URL(url);
  if (u.searchParams.get('sslmode') === 'require') {
    u.searchParams.set('sslmode', 'verify-full');
  }
  const enableChannelBinding = u.searchParams.get('channel_binding') === 'require';
  u.searchParams.delete('channel_binding');
  // A connection attempt gives up after 10 s instead of hanging a request; a
  // query after `queryTimeoutMs` (pg's own clock, so it works the same through
  // Neon's pooled address), and its connection is closed
  return {
    connectionString: u.toString(), max: 5, connectionTimeoutMillis: 10_000, enableChannelBinding,
    ...(queryTimeoutMs ? { query_timeout: queryTimeoutMs } : {}),
  };
}

/** The app's limit on one query (DATABASE.md §5); scripts, which copy and check in bulk, have none */
export const APP_QUERY_TIMEOUT_MS = 30_000;

export interface OpenOptions {
  /** A query gives up after this long (the app: APP_QUERY_TIMEOUT_MS); left out → no limit */
  queryTimeoutMs?: number;
  /** Create and upgrade the tables first (default). Off when the app runs on a login that may only read and write rows */
  schema?: boolean;
}

/** Opens a pool on a Postgres connection string (Docker locally, Neon on the live site). */
export async function openPostgres(url: string, { queryTimeoutMs }: OpenOptions = {}): Promise<Db> {
  const { Pool } = await import('pg');
  const pool = new Pool(poolConfig(url, { queryTimeoutMs }));
  // An idle connection the server closes (Neon suspending, a network drop) is
  // reported here; without a listener Node would crash the whole process. The
  // pool drops that connection and opens a new one on the next query.
  pool.on('error', (err) => console.error('[db] idle connection closed:', err.message));
  return {
    async query<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await pool.query(sql, [...params])).rows as T[];
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async transaction(fn) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        return await fromPgClient(client, async () => {}, (err) => {
          broken = err;
        }).transaction(fn);
      } finally {
        // Given an error, the pool closes this connection instead of reusing it
        client.release(broken);
      }
    },
    async close() {
      await pool.end();
    },
  };
}

/** Opens the database at `url` and makes sure every table exists (unless `schema: false`). */
export async function openDatabase(url: string, { schema = true, ...options }: OpenOptions = {}): Promise<Db> {
  const db = await openPostgres(url, options);
  if (!schema) {return db;}
  try {
    await applySchema(db);
  } catch (err) {
    await db.close();
    throw err;
  }
  return db;
}

/**
 * Scripts run under vitest, which doesn't load .env.local: read just
 * DATABASE_URL from it (no other keys, so a script never picks up an AI key).
 */
export function loadDatabaseUrl(): string | null {
  const file = path.join(process.cwd(), '.env.local');
  if (!process.env.DATABASE_URL && existsSync(file)) {
    const m = /^DATABASE_URL=(.*)$/m.exec(readFileSync(file, 'utf8'));
    if (m?.[1]) {
      process.env.DATABASE_URL = m[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  return process.env.DATABASE_URL || null;
}

/** `$1, $2, …, $n` for an INSERT with n values */
export const placeholders = (n: number): string => Array.from({ length: n }, (_, i) => `$${i + 1}`).join(', ');

/** Numbers from Postgres: BIGINT, COUNT and SUM come back as strings from `pg`. */
export const num = (v: unknown): number => Number(v);
export const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
