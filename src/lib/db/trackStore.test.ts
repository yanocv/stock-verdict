// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { openTrackStore, type NewCohort } from './trackStore';

const cohort = (over: Partial<NewCohort> = {}): NewCohort => ({
  month: '2027-01', runAt: '2027-01-04T07:00:00Z', engineVersionId: null, pilot: false, universe: ['4503.T', '4751.T'],
  members: [{ ticker: '4503.T', verdictId: null, signalPrice: 2879 }], ...over,
});

describe('track store', () => {
  it('saves cohorts with their BUYs and reads them back in run order', () => {
    const s = openTrackStore(':memory:');
    s.saveCohort(cohort({ month: '2027-02', runAt: '2027-02-01T07:00:00Z', members: [] }));
    s.saveCohort(cohort());
    expect(s.cohorts().map((c) => [c.month, c.tickers])).toEqual([['2027-01', ['4503.T']], ['2027-02', []]]);
    expect(s.hasCohort('2027-01')).toBe(true);
    s.close();
  });

  it('one counted cohort per month (the first run counts); pilots any time', () => {
    const s = openTrackStore(':memory:');
    s.saveCohort(cohort());
    expect(() => s.saveCohort(cohort())).toThrow(/already exists/);
    s.saveCohort(cohort({ pilot: true }));
    s.saveCohort(cohort({ pilot: true }));
    expect(s.cohorts().filter((c) => c.pilot)).toHaveLength(2);
    expect(() => s.saveCohort(cohort({ month: '2027-1' }))).toThrow();
    s.close();
  });
});
