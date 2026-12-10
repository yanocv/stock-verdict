import { describe, it, expect } from 'vitest';
import { isFalling, trendOf } from './trend';

describe('trendOf', () => {
  it('down under both averages, up over both, else mixed; null without history', () => {
    expect(trendOf({ trendVsSma50: 'below', trendVsSma200: 'below' })).toBe('down');
    expect(trendOf({ trendVsSma50: 'above', trendVsSma200: 'above' })).toBe('up');
    expect(trendOf({ trendVsSma50: 'above', trendVsSma200: 'below' })).toBe('mixed');
    expect(trendOf({ trendVsSma50: null, trendVsSma200: 'below' })).toBeNull();
    expect(trendOf(null)).toBeNull();
    expect(isFalling({ trendVsSma50: 'below', trendVsSma200: 'below' })).toBe(true);
  });
});
