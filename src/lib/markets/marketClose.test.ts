import { describe, it, expect } from 'vitest';
import { checkDue, finishedBars, lastClose } from './marketClose';

const iso = (d: Date) => d.toISOString();

describe('lastClose', () => {
  it('Tokyo: 15:30 JST = 06:30 UTC, same day once past, else the previous weekday', () => {
    expect(iso(lastClose('JP', new Date('2026-12-10T07:00:00Z')))).toBe('2026-12-10T06:30:00.000Z'); // Thu 16:00 JST
    expect(iso(lastClose('JP', new Date('2026-12-10T05:00:00Z')))).toBe('2026-12-09T06:30:00.000Z'); // Thu 14:00 JST
    expect(iso(lastClose('JP', new Date('2026-12-14T01:00:00Z')))).toBe('2026-12-11T06:30:00.000Z'); // Mon 10:00 JST → Fri
  });

  it('New York: 16:00 local, winter and summer time', () => {
    expect(iso(lastClose('US', new Date('2026-12-10T22:00:00Z')))).toBe('2026-12-10T21:00:00.000Z'); // EST
    expect(iso(lastClose('US', new Date('2026-07-01T21:00:00Z')))).toBe('2026-07-01T20:00:00.000Z'); // EDT
    expect(iso(lastClose('US', new Date('2026-12-12T15:00:00Z')))).toBe('2026-12-11T21:00:00.000Z'); // Saturday → Friday
  });
});

describe('checkDue', () => {
  const now = new Date('2026-12-10T07:00:00Z'); // Thu 16:00 JST
  it('due with no earlier check; never without positions', () => {
    expect(checkDue(null, ['7203.T'], now)).toBe(true);
    expect(checkDue(null, [], now)).toBe(false);
  });
  it('due when a held market closed after the last check', () => {
    expect(checkDue('2026-12-10T06:00:00Z', ['7203.T'], now)).toBe(true); // checked before today's Tokyo close
    expect(checkDue('2026-12-10T06:45:00Z', ['7203.T'], now)).toBe(false);
    // US close (Wed 21:00 UTC) came before that check: not due
    expect(checkDue('2026-12-10T06:45:00Z', ['7203.T', 'AAPL'], now)).toBe(false);
    expect(checkDue('2026-12-09T20:00:00Z', ['AAPL'], now)).toBe(true);
  });
});

describe('finishedBars', () => {
  const bars = [{ date: '2026-12-09' }, { date: '2026-12-10' }];
  it("drops today's bar until the close", () => {
    expect(finishedBars(bars, 'JP', new Date('2026-12-10T02:00:00Z')).map((b) => b.date)).toEqual(['2026-12-09']); // 11:00 JST
    expect(finishedBars(bars, 'JP', new Date('2026-12-10T06:31:00Z'))).toHaveLength(2); // 15:31 JST
    expect(finishedBars(bars, 'US', new Date('2026-12-10T18:00:00Z')).map((b) => b.date)).toEqual(['2026-12-09']); // 13:00 New York
  });
});

describe('isWeekClose', () => {
  it('from the Friday close to Monday before the open, in each market', async () => {
    const { isWeekClose } = await import('./marketClose');
    // 2026-12-11 is a Friday. Tokyo closes 06:30 UTC; New York 21:00 UTC (EST)
    expect(isWeekClose('JP', new Date('2026-12-11T06:00:00Z'))).toBe(false); // Friday session
    expect(isWeekClose('JP', new Date('2026-12-11T07:00:00Z'))).toBe(true); // after Friday's close
    expect(isWeekClose('JP', new Date('2026-12-13T12:00:00Z'))).toBe(true); // Sunday
    expect(isWeekClose('JP', new Date('2026-12-14T00:30:00Z'))).toBe(false); // Monday 09:30 JST, market open
    expect(isWeekClose('JP', new Date('2026-12-10T07:00:00Z'))).toBe(false); // Thursday close
    expect(isWeekClose('US', new Date('2026-12-11T22:00:00Z'))).toBe(true);
    expect(isWeekClose('US', new Date('2026-12-11T20:00:00Z'))).toBe(false);
  });
});
