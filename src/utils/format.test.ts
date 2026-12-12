import { describe, it, expect } from 'vitest';
import {
  DASH, formatBigMoney, formatDate, formatMoney, formatNumber, formatPercent, formatPerShare, formatRatio,
  formatSignedPercent, formatSignedRatio, formatWeight, signClass,
} from './format';

describe('formatMoney', () => {
  it('shows yen without decimals and dollars with two', () => {
    expect(formatMoney(1234.5, 'JPY')).toMatch(/1,235/);
    expect(formatMoney(12.345, 'USD')).toMatch(/12\.35/);
  });

  it('keeps the stock’s own currency', () => {
    expect(formatMoney(10, 'EUR')).toMatch(/€/);
  });

  it('keeps fractions of a yen for per-share amounts', () => {
    expect(formatPerShare(15.67, 'JPY')).toMatch(/15\.67/);
    expect(formatPerShare(15, 'JPY')).not.toMatch(/\./);
  });

  it('shows a dash for missing values', () => {
    expect(formatMoney(null, 'JPY')).toBe(DASH);
    expect(formatMoney(Number.NaN, 'USD')).toBe(DASH);
  });
});

describe('formatBigMoney', () => {
  it('abbreviates trillions, billions and millions', () => {
    expect(formatBigMoney(1.5e12, 'JPY')).toBe('¥1.50T');
    expect(formatBigMoney(-2.25e9, 'USD')).toBe('-$2.25B');
    expect(formatBigMoney(3e6, 'USD')).toBe('$3.00M');
  });
});

describe('percent formats', () => {
  it('formats values already in percent', () => {
    expect(formatPercent(12.345)).toBe('12.3%');
    expect(formatSignedPercent(1.234)).toBe('+1.23%');
    expect(formatSignedPercent(-1.234)).toBe('−1.23%');
  });

  it('formats ratios', () => {
    expect(formatRatio(0.123)).toBe('12.3%');
    expect(formatSignedRatio(0.123)).toBe('+12.3%');
    expect(formatSignedRatio(-0.05)).toBe('−5.0%');
    expect(formatWeight(0.35)).toBe('35%');
  });

  it('shows a dash for missing values', () => {
    expect(formatPercent(null)).toBe(DASH);
    expect(formatSignedRatio(undefined)).toBe(DASH);
    expect(formatNumber(null)).toBe(DASH);
  });
});

describe('signClass', () => {
  it('colours gains and losses', () => {
    expect(signClass(0.1)).toBe('text-green-600');
    expect(signClass(-0.1)).toBe('text-red-500');
    expect(signClass(null)).toBe('');
  });
});

describe('formatDate', () => {
  it('shows a dash when there is no date and the raw text when it cannot be read', () => {
    expect(formatDate(null)).toBe(DASH);
    expect(formatDate('soon')).toBe('soon');
  });
});
