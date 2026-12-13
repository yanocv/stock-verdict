import { describe, it, expect } from 'vitest';
import { formatIndexPrice, sparkPath } from './utils';

describe('formatIndexPrice', () => {
  it('shows exchange rates with up to 4 decimals', () => {
    expect(formatIndexPrice(155.2, 'JPY=X')).toBe('155.20');
    expect(formatIndexPrice(1.08456, 'EURUSD=X')).toBe('1.0846');
  });

  it('drops decimals for large index levels', () => {
    expect(formatIndexPrice(48994.12, '^N225')).toBe('48,994');
    expect(formatIndexPrice(23.25, '^VIX')).toBe('23.25');
  });
});

describe('sparkPath', () => {
  it('puts the lowest close at the bottom and the highest at the top', () => {
    expect(sparkPath([10, 20, 15], 100, 36, 1)).toBe('M0 35 L50 1 L100 18');
  });

  it('draws a flat series through the middle', () => {
    expect(sparkPath([5, 5], 120, 36)).toBe('M0 18 L120 18');
  });

  it('is empty with fewer than two closes', () => {
    expect(sparkPath([], 120, 36)).toBe('');
    expect(sparkPath([1], 120, 36)).toBe('');
  });
});
