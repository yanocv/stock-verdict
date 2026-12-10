import { describe, it, expect } from 'vitest';
import { parseJgbTenYear, reiwaDate, valueAtClose } from './macroService';
import { lastClose } from '@/lib/markets/marketClose';

// Shape of the Ministry of Finance CSV after Shift_JIS decoding
const CSV = [
  '国債金利情報 (令和8年10月),,,,,,,,,,,,,,,(単位 : %)',
  '基準日,1年,2年,3年,4年,5年,6年,7年,8年,9年,10年,15年,20年,25年,30年,40年',
  'R8.10.21,1.657,1.914,2.032,2.188,2.309,2.407,2.518,2.667,2.792,2.923,3.451,3.726,4.008,3.98,3.994',
  'R8.10.22,1.66,1.914,2.028,2.184,2.304,2.399,2.508,2.659,2.785,2.914,3.438,3.707,3.985,3.952,3.959',
  ',,,,,,,,,,,,,,,',
  '※最新のcsvデータがダウンロードできない場合…,,,,,,,,,,,,,,,',
].join('\r\n');

describe('parseJgbTenYear', () => {
  it('reads the 10-year column of the latest day', () => {
    expect(parseJgbTenYear(CSV)).toBe(2.914);
  });

  it('skips a latest row with no 10-year value', () => {
    expect(parseJgbTenYear(`${CSV}\r\nR8.10.23,1.6,,,,,,,,,-,,,,,`)).toBe(2.914);
    expect(parseJgbTenYear(`${CSV}\r\nR8.10.23,1.6,,,,,,,,,,,,,,`)).toBe(2.914);
  });

  it('returns null when there are no data rows', () => {
    expect(parseJgbTenYear('基準日,1年,2年\r\n,,')).toBeNull();
  });
});

describe('JGB yield at the last Tokyo close', () => {
  it('reads Reiwa dates', () => {
    expect(reiwaDate('R8.10.22')).toBe('2026-10-22');
    expect(reiwaDate('R8.1.5')).toBe('2026-01-05');
    expect(reiwaDate('H30.1.5')).toBeNull();
  });

  it('skips rows after the last close date (published before 15:30)', () => {
    expect(parseJgbTenYear(CSV, '2026-10-21')).toBe(2.923);
    expect(parseJgbTenYear(CSV, '2026-10-22')).toBe(2.914);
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
