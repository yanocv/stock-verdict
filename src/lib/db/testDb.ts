import type { PGlite } from '@electric-sql/pglite';
import { applySchema } from './schema';
import type { Db, SqlValue } from './client';

/** Hook timeout for opening and emptying a test database: slow when many test files start one at once. */
export const DB_HOOK_TIMEOUT = 60_000;

type Pglite = PGlite;

function wrapPglite(pg: Pglite): Db {
  const wrap = (q: { query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>; exec(sql: string): Promise<unknown> }): Db => ({
    async query<T>(sql: string, params: readonly SqlValue[] = []) {
      return (await q.query(sql, [...params])).rows as T[];
    },
    async exec(sql) {
      await q.exec(sql);
    },
    async transaction(fn) {
      return pg.transaction((tx) => fn(wrap(tx)));
    },
    async close() {
      await pg.close();
    },
  });
  return wrap(pg);
}

/**
 * In-process Postgres (PGlite) for tests: each call is a new, empty database,
 * with the full schema unless `schema` is false (to test upgrades).
 */
export async function openTestDb(schema = true): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = wrapPglite(new PGlite());
  if (schema) {await applySchema(db);}
  return db;
}

/**
 * The test database and a `pg`-Pool-like handle on the same in-process
 * Postgres, for libraries that take a pool (Better Auth, src/lib/auth/auth.ts).
 * PGlite has one connection, so every "client" is that connection.
 */
export async function openTestDbWithPool(): Promise<{ db: Db; pool: TestPool }> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  const db = wrapPglite(pg);
  await applySchema(db);
  const client = {
    async query(sql: string, params: unknown[] = []) {
      const r = await pg.query(sql, params);
      return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length, command: sql.trim().split(/\s+/)[0]?.toUpperCase() ?? '' };
    },
    release() {},
  };
  return { db, pool: { connect: async () => client, end: async () => {} } };
}

/** The part of a `pg` Pool that Kysely's Postgres dialect uses */
export interface TestPool {
  connect(): Promise<{ query(sql: string, params?: unknown[]): Promise<{ rows: unknown[]; rowCount: number; command: string }>; release(): void }>;
  end(): Promise<void>;
}

/**
 * Empties every table and restarts the ids, so one test database can serve a
 * whole test file (opening one takes about a second). TRUNCATE doesn't fire
 * the append-only triggers, which guard UPDATE and DELETE.
 */
export async function resetTestDb(db: Db): Promise<void> {
  const tables = await db.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  if (tables.length > 0) {
    await db.exec(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE;`);
  }
}
