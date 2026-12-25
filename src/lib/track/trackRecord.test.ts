// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createTrackStore } from '@/lib/db/trackStore';
import { buildTrackRecord } from './trackRecord';
import type { Bar } from './evaluate';

let testDb: Db;
beforeAll(async () => {
  testDb = await openTestDb();
}, DB_HOOK_TIMEOUT);
afterAll(async () => {
  await testDb.close();
});
beforeEach(async () => {
  await resetTestDb(testDb);
}, DB_HOOK_TIMEOUT);

const days = (from: string, n: number, price: (i: number) => number): Bar[] =>
  Array.from({ length: n }, (_, i) => ({ date: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10), close: price(i) }));

describe('buildTrackRecord', () => {
  it('judges saved cohorts with fetched prices, newest first', async () => {
    const s = createTrackStore(testDb);
    await s.saveCohort({ month: '2027-01', runAt: '2027-01-04T07:00:00Z', engineVersionId: null, pilot: false, universe: [], members: [{ ticker: 'A.T', verdictId: null, signalPrice: 100 }] });
    await s.saveCohort({ month: '2027-02', runAt: '2027-02-01T07:00:00Z', engineVersionId: null, pilot: false, universe: [], members: [] });
    const asked: string[] = [];
    const r = await buildTrackRecord(s, async (t) => {
      asked.push(t);
      return days('2027-01-04', 60, (i) => (t === 'A.T' ? 100 + i : 400));
    }, new Date('2027-03-01T00:00:00Z'));
    expect(asked.sort()).toEqual(['1306.T', 'A.T']);
    expect(r.results.map((x) => x.cohort.month)).toEqual(['2027-02', '2027-01']);
    expect(r.results[1]!.entryDate).toBe('2027-01-05');
    expect(r.summary.counted).toBe(2);
    expect(r.summary.emptyMonths).toBe(1);
    expect(r.benchmarkMissing).toBe(false);
  });
});
