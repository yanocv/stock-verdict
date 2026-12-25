import { describe, it, expect } from 'vitest';
import { KEY_FIELDS, LIVE_COVERAGE_MIN_ROWS, coverageOf, lowCoverage, type KeyField } from './fieldCoverage';

const all = Object.fromEntries(KEY_FIELDS.map((f) => [f, true])) as Record<KeyField, boolean>;
const rows = (n: number, missing: Partial<Record<KeyField, boolean>> = {}, missingIn = n) =>
  Array.from({ length: n }, (_, i) => ({ fields: i < missingIn ? { ...all, ...missing } : all }));

describe('lowCoverage (live screener missing-field warning)', () => {
  it('flags a field fewer than half of the stocks have', () => {
    // 2026-12-08: revenue missing for every stock
    const out = lowCoverage(rows(60, { revenue: false }));
    expect(out).toEqual([{ field: 'revenue', have: 0, of: 60, share: 0 }]);
  });

  it('stays quiet at normal coverage (capex 93% in the last snapshot)', () => {
    expect(lowCoverage(rows(100, { capex: false }, 7))).toEqual([]);
  });

  it('waits for enough stocks, and ignores failed rows and rows without field records (saved scan)', () => {
    expect(lowCoverage(rows(LIVE_COVERAGE_MIN_ROWS - 1, { revenue: false }))).toEqual([]);
    const saved = Array.from({ length: 225 }, () => ({}));
    expect(lowCoverage(saved)).toEqual([]);
    const withFailed = [...rows(LIVE_COVERAGE_MIN_ROWS, { eps: false }), { error: 'Failed to fetch data' }];
    expect(lowCoverage(withFailed)[0]).toMatchObject({ field: 'eps', of: LIVE_COVERAGE_MIN_ROWS });
  });

  it('coverageOf counts every key field', () => {
    expect(coverageOf(rows(4, { priceHistory: false }, 1))?.find((c) => c.field === 'priceHistory')).toEqual({ field: 'priceHistory', have: 3, of: 4, share: 0.75 });
    expect(coverageOf([])).toBeNull();
  });

  it('leaves out a field no row records (added after an older snapshot), instead of 0%', () => {
    const { debt: _debt, ...older } = all;
    const cov = coverageOf([{ fields: older }, { fields: older }]);
    expect(cov?.map((c) => c.field)).not.toContain('debt');
    expect(cov?.find((c) => c.field === 'equity')?.share).toBe(1);
  });
});
