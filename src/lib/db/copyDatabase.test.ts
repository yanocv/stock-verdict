// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';
import { copyFromPostgres, copyFromSqlite, tableCounts } from './copyDatabase';
import { createPortfolioStore } from './portfolioStore';

/** A few tables of the old SQLite file, as it was before the move (no user_rules risk columns). */
const oldSqlite = () => {
  const s = new DatabaseSync(':memory:');
  s.exec(`
    CREATE TABLE stocks (ticker TEXT PRIMARY KEY, name TEXT, market TEXT NOT NULL, sector TEXT, industry TEXT,
      currency TEXT, financial_currency TEXT, updated_at TEXT NOT NULL);
    CREATE TABLE engine_versions (id INTEGER PRIMARY KEY, params_hash TEXT NOT NULL UNIQUE, params_json TEXT NOT NULL,
      app_version TEXT, created_at TEXT NOT NULL);
    CREATE TABLE verdicts (id INTEGER PRIMARY KEY, ticker TEXT NOT NULL, engine_version_id INTEGER NOT NULL,
      created_at TEXT NOT NULL, data_as_of TEXT, source TEXT NOT NULL, price REAL NOT NULL, recommendation TEXT NOT NULL,
      score_overall REAL NOT NULL, confidence INTEGER NOT NULL, missing_data_json TEXT NOT NULL, reasons_json TEXT NOT NULL);
    CREATE TABLE positions (id INTEGER PRIMARY KEY, ticker TEXT NOT NULL, account TEXT NOT NULL, buy_price REAL NOT NULL,
      shares INTEGER NOT NULL, bought_on TEXT NOT NULL, peak_price REAL NOT NULL, last_verdict TEXT,
      status TEXT NOT NULL DEFAULT 'open', closed_on TEXT, notes TEXT);
    INSERT INTO stocks VALUES ('7203.T', 'Toyota', 'JP', 'Consumer Cyclical', 'Auto Manufacturers', 'JPY', 'JPY', '2026-12-01');
    INSERT INTO engine_versions VALUES (3, 'h', '{}', NULL, '2026-12-01');
    INSERT INTO verdicts VALUES (41, '7203.T', 3, '2026-12-01T07:00:00Z', '2026-12-01', 'full', 3012.5, 'WAIT', 6.1, 55, '[]', '{}');
    INSERT INTO verdicts VALUES (42, '7203.T', 3, '2026-12-02T07:00:00Z', '2026-12-02', 'screener', 3020.25, 'BUY', 7.2, 61, '[]', '{}');
    INSERT INTO positions VALUES (7, '7203.T', 'nisa', 3000, 100, '2026-12-01', 3100, 'BUY', 'open', NULL, NULL);
  `);
  return s;
};

describe('copyFromSqlite (npm run db:copy)', () => {
  let db: Db;
  beforeAll(async () => {
    db = await openTestDb();
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
  }, DB_HOOK_TIMEOUT);

  it('copies every row with its id, and new rows continue after the highest id', async () => {
    const src = oldSqlite();
    const result = await copyFromSqlite(src, db);
    expect(result.find((r) => r.table === 'verdicts')).toEqual({ table: 'verdicts', rows: 2 });
    expect(result.find((r) => r.table === 'alerts')).toEqual({ table: 'alerts', rows: 0 });
    const verdicts = await db.query<{ id: number; price: number }>('SELECT id, price FROM verdicts ORDER BY id');
    expect(verdicts).toEqual([{ id: 41, price: 3012.5 }, { id: 42, price: 3020.25 }]);
    const store = createPortfolioStore(db);
    expect(await store.position(7)).toMatchObject({ ticker: '7203.T', sharesHeld: 100, peakPrice: 3100 });
    expect(await store.addPosition({ ticker: '6762', account: 'taxable', buyPrice: 2000, shares: 100, boughtOn: '2026-12-03' })).toBe(8);
    src.close();
  });

  it('refuses a database that already has data, so it never copies twice', async () => {
    const src = oldSqlite();
    await copyFromSqlite(src, db);
    await expect(copyFromSqlite(src, db)).rejects.toThrow(/already has rows/);
    src.close();
  });
});

describe('copyFromPostgres (npm run db:push)', () => {
  let src: Db;
  let target: Db;
  beforeAll(async () => {
    [src, target] = await Promise.all([openTestDb(), openTestDb()]);
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await Promise.all([src.close(), target.close()]);
  });
  beforeEach(async () => {
    await Promise.all([resetTestDb(src), resetTestDb(target)]);
  }, DB_HOOK_TIMEOUT);

  it('copies every table with its ids, row counts match, and new ids continue after the copied ones', async () => {
    await copyFromSqlite(oldSqlite(), src);
    await src.query("INSERT INTO sec_companies (ticker, cik, fetched_at) VALUES ('AAPL', 320193, '2026-12-20')");
    const result = await copyFromPostgres(src, target);
    expect(result).toEqual(await tableCounts(src));
    expect(await tableCounts(target)).toEqual(await tableCounts(src));
    const [aapl] = await target.query<{ ticker: string; cik: unknown }>('SELECT ticker, cik FROM sec_companies');
    expect([aapl?.ticker, Number(aapl?.cik)]).toEqual(['AAPL', 320193]);
    const store = createPortfolioStore(target);
    expect(await store.addPosition({ ticker: '6762', account: 'taxable', buyPrice: 2000, shares: 100, boughtOn: '2026-12-03' })).toBe(8);
  });

  it('refuses a target that already has data', async () => {
    await copyFromSqlite(oldSqlite(), src);
    await copyFromPostgres(src, target);
    await expect(copyFromPostgres(src, target)).rejects.toThrow(/already has rows in stocks/);
  });
});
