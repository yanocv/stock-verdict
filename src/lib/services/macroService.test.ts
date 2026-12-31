import { describe, it, expect, vi, afterEach } from 'vitest';
import { jgbTenYear, jgbTenYearDays, reiwaDate, valueAtClose } from './macroService';
import { lastClose } from '@/lib/markets/marketClose';
import type { MarketValueStore } from '@/lib/db/marketValueStore';
import type { DatedValue } from '@/types/macro';

// Shape of the Ministry of Finance CSV after Shift_JIS decoding
const CSV = [
  '国債金利情報 (令和8年10月),,,,,,,,,,,,,,,(単位 : %)',
  '基準日,1年,2年,3年,4年,5年,6年,7年,8年,9年,10年,15年,20年,25年,30年,40年',
  'R8.10.21,1.657,1.914,2.032,2.188,2.309,2.407,2.518,2.667,2.792,2.923,3.451,3.726,4.008,3.98,3.994',
  'R8.10.22,1.66,1.914,2.028,2.184,2.304,2.399,2.508,2.659,2.785,2.914,3.438,3.707,3.985,3.952,3.959',
  ',,,,,,,,,,,,,,,',
  '※最新のcsvデータがダウンロードできない場合…,,,,,,,,,,,,,,,',
].join('\r\n');

const OCTOBER = [
  { date: '2026-10-21', value: 2.923 },
  { date: '2026-10-22', value: 2.914 },
];

describe('jgbTenYearDays', () => {
  it("reads every day's 10-year column, oldest first", () => {
    expect(jgbTenYearDays(CSV)).toEqual(OCTOBER);
  });

  it('leaves out a day with no 10-year value', () => {
    expect(jgbTenYearDays(`${CSV}\r\nR8.10.23,1.6,,,,,,,,,-,,,,,`)).toEqual(OCTOBER);
    expect(jgbTenYearDays(`${CSV}\r\nR8.10.23,1.6,,,,,,,,,,,,,,`)).toEqual(OCTOBER);
  });

  it('gives no days when there are no data rows', () => {
    expect(jgbTenYearDays('基準日,1年,2年\r\n,,')).toEqual([]);
  });

  it('reads Reiwa dates', () => {
    expect(reiwaDate('R8.10.22')).toBe('2026-10-22');
    expect(reiwaDate('R8.1.5')).toBe('2026-01-05');
    expect(reiwaDate('H30.1.5')).toBeNull();
  });
});

/** Saved days in memory, answered like the database: the latest on or before a date */
function memoryStore(saved: DatedValue[] = []) {
  const days = new Map(saved.map((d) => [d.date, d.value]));
  return {
    save: vi.fn<MarketValueStore['save']>(async (_series, list) => {
      for (const d of list) {days.set(d.date, d.value);}
    }),
    latest: vi.fn<MarketValueStore['latest']>(async (_series, onOrBefore) => {
      const date = [...days.keys()].filter((d) => d <= onOrBefore).sort().at(-1);
      return date ? { date, value: days.get(date)! } : null;
    }),
  };
}

describe('jgbTenYear (the yield at the last Tokyo close, CALCULATIONS §1.1)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Thursday 2026-10-22, 16:00 JST: after that day's close
  const afterClose = new Date('2026-10-22T07:00:00Z');

  it("uses the file's day of the last close and saves the file's days, without waiting for the database", async () => {
    const store = memoryStore();
    expect(await jgbTenYear(afterClose, CSV, async () => store)).toEqual({ date: '2026-10-22', value: 2.914 });
    await vi.waitFor(() => expect(store.save).toHaveBeenCalledWith('jgb10y', OCTOBER));
    expect(store.latest).not.toHaveBeenCalled();
  });

  it('skips a day published before the close (12:00 JST: the day before)', async () => {
    expect(await jgbTenYear(new Date('2026-10-22T03:00:00Z'), CSV, async () => null)).toEqual({ date: '2026-10-21', value: 2.923 });
  });

  it("uses the last saved day when the file doesn't load", async () => {
    const store = memoryStore([{ date: '2026-12-24', value: 2.774 }, { date: '2026-12-25', value: 2.765 }]);
    expect(await jgbTenYear(new Date('2026-12-28T07:00:00Z'), null, async () => store)).toEqual({ date: '2026-12-25', value: 2.765 });
    expect(store.save).not.toHaveBeenCalled();
  });

  it("on a month's first business day the new file has no day yet: the last day saved from the month before", async () => {
    const january = ['国債金利情報 (令和9年1月),,,,,,,,,,,,,,,(単位 : %)', '基準日,1年,2年,3年,4年,5年,6年,7年,8年,9年,10年,15年,20年,25年,30年,40年'].join('\r\n');
    const store = memoryStore([{ date: '2026-12-30', value: 2.781 }]);
    // Monday 2027-01-04, 16:00 JST: the first counted TOPIX cohort runs after this close
    expect(await jgbTenYear(new Date('2027-01-04T07:00:00Z'), january, async () => store)).toEqual({ date: '2026-12-30', value: 2.781 });
    expect(store.save).not.toHaveBeenCalled();
  });

  it('null without a saved day or a database, so the DCF uses its fixed rate', async () => {
    expect(await jgbTenYear(afterClose, null, async () => memoryStore())).toBeNull();
    expect(await jgbTenYear(afterClose, null, async () => null)).toBeNull();
    expect(await jgbTenYear(afterClose, null, async () => { throw new Error('database down'); })).toBeNull();
  });

  it("a failed save is logged and doesn't change the answer", async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = memoryStore();
    store.save.mockRejectedValue(new Error('relation "market_values" does not exist'));
    expect(await jgbTenYear(afterClose, CSV, async () => store)).toEqual({ date: '2026-10-22', value: 2.914 });
    await vi.waitFor(() => expect(logged).toHaveBeenCalledWith('[macro] saving the JGB yields failed:', expect.any(Error)));
  });
});

describe('valueAtClose (macro inputs at the last close, CALCULATIONS §1.1)', () => {
  // Thursday 2026-12-10, 11:00 JST = 02:00 UTC: New York last closed on Wednesday 16:00 ET (21:00 UTC)
  const now = new Date('2026-12-10T02:00:00Z');
  const nyClose = lastClose('US', now);

  it('daily bars: the last session that has closed (bars are dated at the open)', () => {
    const bars = [
      { date: '2026-12-08T14:30:00Z', close: 17.1 },
      { date: '2026-12-09T14:30:00Z', close: 18.4 },
    ];
    expect(nyClose.toISOString()).toBe('2026-12-09T21:00:00.000Z');
    expect(valueAtClose(bars, nyClose, 'daily')).toBe(18.4);
    // Wednesday during the session: Tuesday's close
    expect(valueAtClose(bars, lastClose('US', new Date('2026-12-09T18:00:00Z')), 'daily')).toBe(17.1);
  });

  it('hourly bars (USD/JPY, oil, gold): the last bar finished by the close, so later trading does not move it', () => {
    const bars = [
      { date: '2026-12-09T19:00:00Z', close: 155.1 },
      { date: '2026-12-09T20:00:00Z', close: 155.4 }, // 20:00–21:00, ends at the close
      { date: '2026-12-09T21:00:00Z', close: 156.0 },
      { date: '2026-12-10T01:00:00Z', close: 157.2 },
    ];
    expect(valueAtClose(bars, nyClose, 'hourly')).toBe(155.4);
  });

  it('skips missing closes and returns null when nothing has closed', () => {
    expect(valueAtClose([{ date: '2026-12-09T14:30:00Z', close: null }, { date: '2026-12-08T14:30:00Z', close: 17 }], nyClose, 'daily')).toBe(17);
    expect(valueAtClose([{ date: '2026-12-10T14:30:00Z', close: 19 }], nyClose, 'daily')).toBeNull();
  });
});
