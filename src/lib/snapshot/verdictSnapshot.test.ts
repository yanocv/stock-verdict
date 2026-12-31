import { describe, it, expect } from 'vitest';
import {
  checkOfficialFigures, compareSnapshots, coverageAlerts, errorRow, fieldPresence, formatComparison, formatCoverage,
  formatCoverageAlerts, formatOfficialChecks, formatSources, formatSplitComparison, KEY_FIELDS, comparisonFile, pickBaseSnapshot, type Snapshot, type SnapshotRow,
} from './verdictSnapshot';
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

describe('missing-field check (step 5aa)', () => {
  const all = Object.fromEntries(KEY_FIELDS.map((f) => [f, true]));
  const withFields = (ticker: string, missing: string[] = []) =>
    row(ticker, { fields: { ...all, ...Object.fromEntries(missing.map((f) => [f, false])) } });

  it('alerts when a field disappears for many stocks at once (Yahoo dropped totalRevenue, 2026-12-08)', () => {
    const before = snap([withFields('A'), withFields('B'), withFields('C'), withFields('D')]);
    const after = snap([withFields('A', ['revenue']), withFields('B', ['revenue']), withFields('C'), withFields('D')]);
    const alerts = coverageAlerts(before, after);
    expect(alerts).toEqual([{ field: 'revenue', before: 1, after: 0.5, reason: 'drop' }]);
    expect(formatCoverageAlerts(alerts)).toContain('**revenue**: 100% → 50% of stocks since the last run');
  });

  it('alerts on a field most stocks lack, even without a previous run', () => {
    const after = snap([withFields('A', ['capex']), withFields('B', ['capex']), withFields('C')]);
    expect(coverageAlerts(null, after).map((a) => [a.field, a.reason])).toEqual([['capex', 'low']]);
  });

  it('stays quiet for small moves, failed fetches and old snapshots without fields', () => {
    const before = snap([withFields('A'), withFields('B'), withFields('C'), withFields('D'), withFields('E'), withFields('F'), withFields('G')]);
    const after = snap([withFields('A', ['eps']), withFields('B'), withFields('C'), withFields('D'), withFields('E'), withFields('F'), withFields('G'), errorRow('H', 'H', 'x')]);
    expect(coverageAlerts(before, after)).toEqual([]);
    expect(coverageAlerts(snap([row('A')]), after)).toEqual([]);
    expect(formatCoverageAlerts([])).toBe('');
    expect(formatCoverage(before, after)).toContain('| eps | 100% | 86% (6/7) |');
  });

  it('reads presence from the raw inputs', () => {
    const p = fieldPresence({
      stockData: { financials: { eps: 10, forwardEps: null }, balanceSheet: { totalDebt: null } },
      financialHistory: {
        incomeAnnual: [{ revenue: null, netIncome: 5 }, { revenue: 100, netIncome: null }],
        balanceAnnual: [{ shareholderEquity: 50, totalDebt: 20 }],
        cashFlowAnnual: [{ operatingCashFlow: 7, capitalExpenditures: null }],
      },
      priceHistory: [],
    } as unknown as Parameters<typeof fieldPresence>[0]);
    expect(p).toEqual({
      revenue: true, netIncome: true, operatingCashFlow: true, capex: false, equity: true, debt: true, shares: false,
      eps: true, analystEstimate: false, priceHistory: false,
    });
  });

  it('counts debt as present from the quote or any annual statement, not when both lack it', () => {
    const presence = (quoteDebt: number | null, statementDebt: number | null) =>
      fieldPresence({
        stockData: { financials: { eps: 10 }, balanceSheet: { totalDebt: quoteDebt } },
        financialHistory: { incomeAnnual: [], balanceAnnual: [{ totalDebt: statementDebt }], cashFlowAnnual: [] },
        priceHistory: [],
      } as unknown as Parameters<typeof fieldPresence>[0]).debt;
    expect(presence(0, null)).toBe(true);
    expect(presence(null, 5)).toBe(true);
    expect(presence(null, null)).toBe(false);
  });
});

describe('pickBaseSnapshot', () => {
  const files = [
    '2026-12-09T02-18-26-697Z.json',
    '2026-12-09T03-44-41-936Z.json',
    '2026-12-10T00-30-32-219Z-partial.json',
    'comparison.md',
  ];
  it('the latest full snapshot, skipping partial runs and the current file', () => {
    expect(pickBaseSnapshot(files, '2026-12-10T05-00-00-000Z.json')).toBe('2026-12-09T03-44-41-936Z.json');
    expect(pickBaseSnapshot(files, '2026-12-09T03-44-41-936Z.json')).toBe('2026-12-09T02-18-26-697Z.json');
  });
  it('SNAPSHOT_BASE picks any file by name, with or without .json', () => {
    expect(pickBaseSnapshot(files, 'x.json', '2026-12-10T00-30-32-219Z-partial')).toBe('2026-12-10T00-30-32-219Z-partial.json');
    expect(pickBaseSnapshot(files, 'x.json', 'missing')).toBeNull();
  });
  it('nothing to compare with', () => {
    expect(pickBaseSnapshot(['2026-12-10T00-30-32-219Z-partial.json'], 'x.json')).toBeNull();
  });
  it('partial runs write their own report', () => {
    expect(comparisonFile(false)).toBe('comparison.md');
    expect(comparisonFile(true)).toBe('comparison-partial.md');
  });
});

describe('formatSplitComparison', () => {
  const scores = { overall: 6, financials: 6, valuation: 6, health: 6, technical: 5, macro: 5, news: 5 };
  it('counts verdicts under both models and lists the changed stocks with their gates', () => {
    const md = formatSplitComparison(
      [
        {
          ticker: '1111.T', name: 'A', off: { recommendation: 'BUY', scores, confidence: 70 },
          on: {
            recommendation: 'AVOID', scores: { ...scores, overall: 5.2 }, confidence: 70,
            split: { quality: 6, value: 8, expectations: 4, overall: 5.2 },
            caps: [{ gate: '1', to: 'AVOID', reason: 'Japan gate 4 (ROE) failed hard' }],
          },
        },
        {
          ticker: '2222.T', name: 'B', off: { recommendation: 'WAIT', scores, confidence: 60 },
          on: { recommendation: 'WAIT', scores, confidence: 60, split: { quality: 6, value: 5, expectations: 9, overall: 5 }, caps: [] },
        },
      ],
      '2026-12-10T00:00:00Z'
    );
    expect(md).toContain("- Today's model: BUY 1, WAIT 1, AVOID 0");
    expect(md).toContain('- Split model: BUY 0, WAIT 1, AVOID 1');
    expect(md).toContain('- Verdict changed: 1');
    expect(md).toContain('≥ 8: 1');
    expect(md).toContain('| 1 | 1 |');
    expect(md).toContain('| 1111.T A | BUY | AVOID | 6 → 5.2 | 6 / 8 / 4 | 1: Japan gate 4 (ROE) failed hard |');
    expect(md).not.toContain('| 2222.T');
  });

  it('shows which split-model BUYs each candidate gate 5 threshold would cap', () => {
    const buy = (ticker: string, expectations: number) => ({
      ticker, name: ticker, off: { recommendation: 'BUY' as const, scores, confidence: 70 },
      on: { recommendation: 'BUY' as const, scores, confidence: 70, split: { quality: 7, value: 9, expectations, overall: 7 }, caps: [] },
    });
    const wait = { ...buy('W', 9.5), on: { ...buy('W', 9.5).on, recommendation: 'WAIT' as const } };
    const md = formatSplitComparison([buy('B1', 8.5), buy('B2', 6), wait], '2026-12-25T00:00:00Z');
    expect(md).toContain('| ≥ 8 | 2 | B1 |');
    expect(md).toContain('| ≥ 9 | 1 | none |');
    expect(md).toContain('| B2 B2 | 7 | 9 | 6 |');
  });
});

describe('formatSources', () => {
  it('says whether the run reached the database, and warns when the base differs', () => {
    expect(formatSources({ database: true, filings: 198 })).toBe('Database: connected; a saved annual report fed the verdict for 198 stocks.\n\n');
    expect(formatSources({ database: false, filings: 0 })).toMatch(/^\*\*Database: not connected\.\*\*/);
    const mixed = formatSources({ database: true, filings: 198 }, { database: false, filings: 0 });
    expect(mixed).toContain('**The base snapshot was taken without the database**, this one with');
    // Same state, or a base from before the field existed: no warning
    expect(formatSources({ database: true, filings: 198 }, { database: true, filings: 190 })).not.toContain('base snapshot');
    expect(formatSources({ database: true, filings: 198 }, undefined)).not.toContain('base snapshot');
    expect(formatSources(undefined)).toBe('');
  });

  it('says which JGB yield the run used, and warns when the base used another', () => {
    const dec25 = { database: true, filings: 214, jgbTenYear: { date: '2026-12-25', value: 2.765 } };
    expect(formatSources(dec25)).toContain('JGB 10-year yield: 2.765% (2026-12-25).');
    const fixed = formatSources({ database: true, filings: 214, jgbTenYear: null }, dec25);
    expect(fixed).toContain('**JGB 10-year yield: not read**; the DCF used the fixed 2.9%.');
    expect(fixed).toContain('**The base snapshot used a JGB yield of 2.765% (2026-12-25)**, this one the fixed 2.9%');
    // The same yield from another day, or a base from before the field existed: no warning
    expect(formatSources(dec25, { ...dec25, jgbTenYear: { date: '2026-12-24', value: 2.765 } })).not.toContain('base snapshot');
    expect(formatSources(dec25, { database: true, filings: 214 })).not.toContain('base snapshot');
    expect(formatSources({ database: true, filings: 214 })).not.toContain('JGB');
  });

  it('heads the split report', () => {
    const md = formatSplitComparison([], '2026-12-25T00:00:00Z', { database: false, filings: 0 });
    expect(md).toContain('**Database: not connected.**');
    expect(formatSplitComparison([], '2026-12-25T00:00:00Z')).not.toContain('Database:');
  });
});
