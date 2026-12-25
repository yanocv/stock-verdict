/**
 * `npm run db:copy`: copies the old SQLite file (data/kabucheck.db, or
 * KABUCHECK_DB_PATH) into the Postgres at DATABASE_URL, once. Every table and
 * every id is kept; the target must be empty. Start Postgres first with
 * `npm run db:up`. The SQLite file is only read, never changed, so it stays
 * as a backup (docs/DATABASE.md §5).
 */
import { it } from 'vitest';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { copyFromSqlite } from '@/lib/db/copyFromSqlite';
import { closeDb, scriptDb } from '@/lib/db/instances';

it('copy SQLite → Postgres', async () => {
  const file = process.env.KABUCHECK_DB_PATH || 'data/kabucheck.db';
  if (!existsSync(file)) {
    throw new Error(`No SQLite file at ${file}; nothing to copy`);
  }
  const src = new DatabaseSync(file, { readOnly: true });
  try {
    const db = (await scriptDb(true))!;
    const results = await copyFromSqlite(src, db);
    const total = results.reduce((n, r) => n + r.rows, 0);
    console.warn(results.map((r) => `${r.table}: ${r.rows}`).join('\n'));
    console.warn(`Copied ${total} rows from ${file} into Postgres.`);
  } finally {
    src.close();
    await closeDb();
  }
}, 30 * 60_000);
