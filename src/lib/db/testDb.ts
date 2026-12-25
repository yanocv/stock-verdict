import { applySchema } from './schema';
import type { Db, SqlValue } from './client';

/** Hook timeout for opening and emptying a test database: slow when many test files start one at once. */
export const DB_HOOK_TIMEOUT = 60_000;

/**
 * In-process Postgres (PGlite) for tests: each call is a new, empty database,
 * with the full schema unless `schema` is false (to test upgrades).
 */
export async function openTestDb(schema = true): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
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
  const db = wrap(pg);
  if (schema) {await applySchema(db);}
  return db;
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
