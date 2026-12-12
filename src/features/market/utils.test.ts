import { describe, it, expect } from 'vitest';
import { formatIndexPrice, nikkeiTrendValues } from './utils';

describe('formatIndexPrice', () => {
  it('shows exchange rates with up to 4 decimals', () => {
    expect(formatIndexPrice(155.2, 'JPY=X')).toBe('155.20');
    expect(formatIndexPrice(1.08456, 'EURUSD=X')).toBe('1.0846');
  });

  it('drops decimals for large index levels', () => {
    expect(formatIndexPrice(48994.12, '^DJI')).toBe('48,994');
    expect(formatIndexPrice(23.25, '^VIX')).toBe('23.25');
  });
});

describe('nikkeiTrendValues', () => {
  it('reads the side of the 200-day average and rounds the distance from the high', () => {
    expect(nikkeiTrendValues({ vsSma200Pct: 6.2, drawdownPct: 3.6 })).toEqual({ side: 'above', offHigh: 4 });
    expect(nikkeiTrendValues({ vsSma200Pct: -1.5, drawdownPct: 12.4 })).toEqual({ side: 'below', offHigh: 12 });
  });

  it('counts exactly on the average as above, and at the high as 0% off', () => {
    expect(nikkeiTrendValues({ vsSma200Pct: 0, drawdownPct: 0 })).toEqual({ side: 'above', offHigh: 0 });
  });
});
