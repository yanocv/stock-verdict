/**
 * `npm run db:schema`: creates and upgrades the tables at DATABASE_URL, then
 * lists them with their row counts (docs/DATABASE.md §5). The app does this
 * itself on its first query; run it with the owner's login before a deploy
 * when the live site runs on a login that only reads and writes rows
 * (DATABASE_SCHEMA_ON_START=false). The address is given for this one command:
 *
 *   $env:DATABASE_URL = '<owner connection string>'; npm run db:schema
 */
import { it } from 'vitest';
import { loadDatabaseUrl, openDatabase } from '@/lib/db/client';
import { tableCounts } from '@/lib/db/copyDatabase';

it('create and upgrade the tables', async () => {
  const url = loadDatabaseUrl();
  if (!url) {
    throw new Error('Set DATABASE_URL to the database to set up (its owner login)');
  }
  const db = await openDatabase(url);
  try {
    console.warn((await tableCounts(db)).map((t) => `${t.table}: ${t.rows}`).join('\n'));
    console.warn('Schema applied.');
  } finally {
    await db.close();
  }
}, 5 * 60_000);
