import { describe, expect, it } from 'vitest';
import { fixed, officialGap, pct, weightBar } from './utils';

describe('how it works helpers', () => {
  it('writes numbers in one locale', () => {
    expect(fixed(1785.2, 0)).toBe('1,785');
    expect(fixed(0.2, 1)).toBe('0.2');
  });
  it('writes shares as percents without float noise', () => {
    expect(pct(0.2)).toBe('20');
    expect(pct(0.07)).toBe('7');
    expect(pct(0.025)).toBe('2.5');
    expect(pct(0.225)).toBe('22.5');
    expect(pct(2 / 3)).toBe('67');
    expect(pct(0.01)).toBe('1');
  });
  it('scales weight bars to the largest weight', () => {
    expect(weightBar(0.35, 0.35)).toBe('100%');
    expect(weightBar(0.07, 0.35)).toBe('20%');
  });
  it('measures the official gap like the EDINET check', () => {
    expect(officialGap(245.4, 332.1)).toBeCloseTo(0.261, 3);
    expect(officialGap(null, 1)).toBeNull();
  });
});
