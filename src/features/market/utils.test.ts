import { describe, it, expect } from 'vitest';
import { directionOf, formatIndexPrice } from './utils';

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

describe('directionOf', () => {
  it('reads the sign of the change', () => {
    expect([1, -1, 0].map(directionOf)).toEqual(['up', 'down', 'flat']);
  });
});
