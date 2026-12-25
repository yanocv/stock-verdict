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

/** Wraps one `pg` client or pool connection (no nested transactions). */
const fromPgClient = (c: PgLike, close: () => Promise<void>): Db => {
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
        await c.query('ROLLBACK');
        throw err;
      }
    },
    close,
  };
  return db;
};

/** Opens a pool on a Postgres connection string (Docker locally, Neon on the live site). */
export async function openPostgres(url: string): Promise<Db> {
  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: url, max: 5 });
  return {
    async query<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await pool.query(sql, [...params])).rows as T[];
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        return await fromPgClient(client, async () => {}).transaction(fn);
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

/** Opens the database at `url` and makes sure every table exists. */
export async function openDatabase(url: string): Promise<Db> {
  const db = await openPostgres(url);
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
