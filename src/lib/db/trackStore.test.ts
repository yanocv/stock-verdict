// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createTrackStore, type NewCohort } from './trackStore';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';

const cohort = (over: Partial<NewCohort> = {}): NewCohort => ({
  month: '2027-01', runAt: '2027-01-04T07:00:00Z', engineVersionId: null, pilot: false, universe: ['4503.T', '4751.T'],
  members: [{ ticker: '4503.T', verdictId: null, signalPrice: 2879 }], ...over,
});

describe('track store', () => {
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

  it('saves cohorts with their BUYs and reads them back in run order', async () => {
    const s = createTrackStore(db);
    await s.saveCohort(cohort({ month: '2027-02', runAt: '2027-02-01T07:00:00Z', members: [] }));
    await s.saveCohort(cohort());
    expect((await s.cohorts()).map((c) => [c.month, c.tickers])).toEqual([['2027-01', ['4503.T']], ['2027-02', []]]);
    expect(await s.hasCohort('2027-01')).toBe(true);
  });

  it('one counted cohort per month (the first run counts); pilots any time', async () => {
    const s = createTrackStore(db);
    await s.saveCohort(cohort());
    await expect(s.saveCohort(cohort())).rejects.toThrow(/already exists/);
    await s.saveCohort(cohort({ pilot: true }));
    await s.saveCohort(cohort({ pilot: true }));
    expect((await s.cohorts()).filter((c) => c.pilot)).toHaveLength(2);
    await expect(s.saveCohort(cohort({ month: '2027-1' }))).rejects.toThrow();
  });
});
