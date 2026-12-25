/**
 * `npm run db:push`: copies the local Postgres (DATABASE_URL in .env.local)
 * into another, empty Postgres given as TARGET_DATABASE_URL, once: the move
 * to Neon for the live site. Every table and every id is kept; the target's
 * tables are created first, then checked to hold no rows. The address is
 * passed for this one command, never saved in .env.local (docs/DATABASE.md §5):
 *
 *   $env:TARGET_DATABASE_URL = '<Neon connection string>'; npm run db:push
 */
import { it } from 'vitest';
import { openDatabase } from '@/lib/db/client';
import { copyFromPostgres, tableCounts } from '@/lib/db/copyDatabase';
import { closeDb, scriptDb } from '@/lib/db/instances';

it('copy local Postgres → target Postgres', async () => {
  const targetUrl = process.env.TARGET_DATABASE_URL;
  if (!targetUrl) {
    throw new Error('Set TARGET_DATABASE_URL to the empty database to copy into (Neon connection string)');
  }
  const src = (await scriptDb(true))!;
  const where = (url: string) => { const u = new URL(url); return `${u.host}${u.pathname}`; };
  if (where(targetUrl) === where(process.env.DATABASE_URL!)) {
    await closeDb();
    throw new Error('TARGET_DATABASE_URL is the same database as DATABASE_URL');
  }
  const target = await openDatabase(targetUrl);
  try {
    const results = await copyFromPostgres(src, target);
    const after = await tableCounts(target);
    const mismatch = results.filter((r, i) => after[i]?.rows !== r.rows);
    console.warn(results.map((r) => `${r.table}: ${r.rows}`).join('\n'));
    if (mismatch.length > 0) {
      throw new Error(`Row counts differ after the copy: ${mismatch.map((m) => m.table).join(', ')}`);
    }
    console.warn(`Copied ${results.reduce((n, r) => n + r.rows, 0)} rows; every table's row count matches.`);
  } finally {
    await target.close();
    await closeDb();
  }
}, 30 * 60_000);
