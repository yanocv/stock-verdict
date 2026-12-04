import { describe, it, expect } from 'vitest';
import { checkOfficialFigures, compareSnapshots, errorRow, formatComparison, formatOfficialChecks, type Snapshot, type SnapshotRow } from './verdictSnapshot';
import { HAND_CHECKED } from '@/lib/formulas/handChecked.fixtures';

const row = (ticker: string, over: Partial<SnapshotRow> = {}): SnapshotRow => ({
  ...errorRow(ticker, ticker, ''),
  error: null,
  recommendation: 'WAIT',
  score: 6,
  price: 1000,
  fairValue: 1200,
  method: 'dcf-earnings',
  growthRate: 0.03,
  eps: 100,
  ...over,
});
const snap = (rows: SnapshotRow[]): Snapshot => ({ takenAt: '2026-12-03T00:00:00Z', rows });

describe('compareSnapshots', () => {
  it('lists verdict changes with the inputs that moved', () => {
    const before = snap([row('1808.T', { recommendation: 'BUY', fairValue: 3618, method: 'dcf-fcf', growthRate: 0.063 })]);
    const after = snap([row('1808.T', { fairValue: 2003, growthRate: 0, cyclical: 'average' })]);
    const cmp = compareSnapshots(before, after);
    expect(cmp.counts.before.BUY).toBe(1);
    expect(cmp.counts.after.WAIT).toBe(1);
    const ch = cmp.changes[0]!;
    expect(ch.kinds).toEqual(['verdict', 'fairValue']);
    expect(ch.fairValueChange).toBe(-44.6);
    expect(ch.drivers.map((d) => d.key)).toEqual(['method', 'growthRate', 'cyclical']);
  });

  it('ignores fair value moves within 10% and price moves alone', () => {
    const cmp = compareSnapshots(snap([row('7203.T')]), snap([row('7203.T', { fairValue: 1250, price: 1100 })]));
    expect(cmp.changes).toEqual([]);
  });

  it('lists a fair value that appears or disappears, errors, added and removed stocks', () => {
    const before = snap([row('A'), row('B'), row('C')]);
    const after = snap([row('A', { fairValue: null }), { ...errorRow('B', 'B', new Error('Yahoo 429')) }, row('D')]);
    const kinds = Object.fromEntries(compareSnapshots(before, after).changes.map((c) => [c.ticker, c.kinds]));
    expect(kinds).toEqual({ A: ['fairValue'], B: ['error'], C: ['removed'], D: ['added'] });
  });

  it('puts verdict changes first and writes a readable report', () => {
    const before = snap([row('A', { fairValue: 1000 }), row('B')]);
    const after = snap([row('A', { fairValue: 2000 }), row('B', { recommendation: 'AVOID' })]);
    const cmp = compareSnapshots(before, after);
    expect(cmp.changes.map((c) => c.ticker)).toEqual(['B', 'A']);
    const md = formatComparison(before, after, cmp);
    expect(md).toContain('### B B: WAIT → AVOID');
    expect(md).toContain('fair value 1,000 → 2,000 (+100%)');
  });
});

describe('checkOfficialFigures (step 5w)', () => {
  it("compares Yahoo's row for the same fiscal year with the official figures", () => {
    const c = HAND_CHECKED.find((x) => x.ticker === '1808.T')!;
    const row = (extra: object) => [{ period: c.fiscalYearEnd, endDate: `${c.fiscalYearEnd}T00:00:00.000Z`, ...extra }];
    const checks = checkOfficialFigures(c, {
      incomeAnnual: row({ netIncome: c.netIncome }),
      balanceAnnual: row({ shareholderEquity: c.equity * 1.02, sharesOutstanding: c.sharesIssued - c.treasuryShares }),
      cashFlowAnnual: [],
    });
    expect(checks.map((x) => [x.field, x.ok])).toEqual([
      ['netIncome', true], ['equity', false], ['sharesOutstanding', true], ['operatingCashFlow', false],
    ]);
    expect(checks[1]!.diffPct).toBe(2);
    expect(formatOfficialChecks(checks)).toContain('| 1808.T | equity |');
  });
});
