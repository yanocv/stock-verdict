import { describe, it, expect } from 'vitest';
import { dataWarningMessage, daysUntil, vixBand } from './utils';

describe('daysUntil', () => {
  const now = new Date('2026-12-12T00:00:00Z').getTime();

  it('counts whole days ahead, zero for today and negative once passed', () => {
    expect(daysUntil('2026-12-15T00:00:00Z', now)).toBe(3);
    expect(daysUntil('2026-12-12T00:00:00Z', now)).toBe(0);
    expect(daysUntil('2026-12-10T00:00:00Z', now)).toBe(-2);
  });

  it('is null without a readable date', () => {
    expect(daysUntil(null, now)).toBeNull();
    expect(daysUntil('soon', now)).toBeNull();
  });
});

describe('vixBand', () => {
  it('splits at 15, 20 and 30', () => {
    expect([14.9, 15, 19.9, 20, 29.9, 30].map(vixBand)).toEqual(['calm', 'normal', 'normal', 'elevated', 'elevated', 'fear']);
  });
});

describe('dataWarningMessage', () => {
  it('fills the figures for each warning', () => {
    expect(dataWarningMessage({ code: 'eps-sources', ours: 1.234, yahoo: 2 })).toEqual({ key: 'dataWarning_eps', values: { ours: '1.23', yahoo: '2.00' } });
    expect(dataWarningMessage({ code: 'one-off-profit', ours: 3, yahoo: 2 }).values).toEqual({ pct: 150 });
    expect(dataWarningMessage({ code: 'too-good', ours: 1, yahoo: null }).values).toEqual({ ratio: '—' });
    expect(dataWarningMessage({ code: 'fcf-unknown' })).toEqual({ key: 'dataWarning_fcf' });
  });
});
