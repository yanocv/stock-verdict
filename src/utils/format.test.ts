import { describe, it, expect } from 'vitest';
import {
  DASH, formatBigMoney, formatDate, formatMoney, formatNumber, formatPercent, formatPerShare, formatRatio,
  formatDateTime, formatScore, formatSignedPercent, formatSignedRatio, formatTime, formatWeight, signClass,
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
    expect(formatSignedPercent(1.234)).toBe('+1.2%');
    expect(formatSignedPercent(-1.234)).toBe('−1.2%');
    expect(formatSignedPercent(1.234, 2)).toBe('+1.23%');
    expect(formatSignedPercent(0)).toBe('0.0%');
    expect(formatSignedPercent(-0.04)).toBe('0.0%');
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
    expect(signClass(0.1)).toBe('text-up');
    expect(signClass(-0.1)).toBe('text-down');
    expect(signClass(0)).toBe('text-muted-foreground');
    expect(signClass(null)).toBe('');
  });
});

describe('formatDate', () => {
  it('shows a dash when there is no date and the raw text when it cannot be read', () => {
    expect(formatDate(null)).toBe(DASH);
    expect(formatDate('soon')).toBe('soon');
  });
});

describe('dates and times (05 Design: YYYY-MM-DD, HH:mm with the market zone)', () => {
  const iso = '2026-12-11T05:42:00Z';

  it('shows the date as YYYY-MM-DD', () => {
    expect(formatDate(iso, 'JST')).toBe('2026-12-11');
    expect(formatDate(iso, 'ET')).toBe('2026-12-11');
    expect(formatDate('2026-12-31T20:00:00Z', 'JST')).toBe('2027-01-01');
  });

  it('shows the time as HH:mm with the zone name', () => {
    expect(formatTime(iso, 'JST')).toBe('14:42 JST');
    expect(formatTime(iso, 'ET')).toBe('00:42 ET');
    expect(formatDateTime(iso, 'JST')).toBe('2026-12-11 14:42 JST');
  });

  it('uses the browser zone without a market', () => {
    expect(formatDateTime(iso)).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });
});

describe('formatScore', () => {
  it('shows one decimal out of 10', () => {
    expect(formatScore(6.66)).toBe('6.7/10');
    expect(formatScore(null)).toBe(DASH);
  });
});
