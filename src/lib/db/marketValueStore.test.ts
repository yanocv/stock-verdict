// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createMarketValueStore } from './marketValueStore';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';

describe('market value store', () => {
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

  const december = [
    { date: '2026-12-24', value: 2.774 },
    { date: '2026-12-25', value: 2.765 },
  ];

  it('gives the latest saved day on or before a date', async () => {
    const s = createMarketValueStore(db);
    await s.save('jgb10y', december);
    expect(await s.latest('jgb10y', '2027-01-04')).toEqual({ date: '2026-12-25', value: 2.765 });
    expect(await s.latest('jgb10y', '2026-12-24')).toEqual({ date: '2026-12-24', value: 2.774 });
    expect(await s.latest('jgb10y', '2026-12-23')).toBeNull();
  });

  it('replaces a changed day, leaves an unchanged one, keeps series apart, and saves nothing for no days', async () => {
    let at = '2026-12-30T07:00:00Z';
    const s = createMarketValueStore(db, () => new Date(at));
    await s.save('jgb10y', december);
    at = '2026-12-31T07:00:00Z';
    await s.save('jgb10y', [...december.slice(0, 1), { date: '2026-12-25', value: 2.77 }, { date: '2026-12-25', value: 2.771 }]);
    await s.save('jgb10y', []);
    expect(await s.latest('jgb10y', '2026-12-31')).toEqual({ date: '2026-12-25', value: 2.771 });
    expect(await s.latest('us10y', '2026-12-31')).toBeNull();
    expect(await db.query('SELECT value_date, saved_at FROM market_values ORDER BY value_date')).toEqual([
      { value_date: '2026-12-24', saved_at: '2026-12-30T07:00:00.000Z' },
      { value_date: '2026-12-25', saved_at: '2026-12-31T07:00:00.000Z' },
    ]);
  });
});
