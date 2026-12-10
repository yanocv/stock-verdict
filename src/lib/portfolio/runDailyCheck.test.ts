// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { openPortfolioStore } from '@/lib/db/portfolioStore';
import type { StoredVerdict, VerdictLog } from '@/lib/db/verdictLog';
import { autoCheckIfDue, runDailyCheck } from './runDailyCheck';

const stubLog = (verdicts: Record<string, Partial<StoredVerdict>>): VerdictLog => ({
  save: () => 0,
  latest: (t) => (verdicts[t] ? ({ id: null, ...verdicts[t] } as unknown as StoredVerdict) : null),
  list: () => [],
  close: () => {},
});

describe('runDailyCheck', () => {
  it('checks open positions against the latest verdict and saves alerts', () => {
    const s = openPortfolioStore(':memory:');
    const toyota = s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 400, boughtOn: '2026-12-01', verdict: 'BUY' });
    s.addPosition({ ticker: '6762.T', account: 'taxable', buyPrice: 2000, shares: 100, boughtOn: '2026-12-01' });
    const log = stubLog({ '7203.T': { recommendation: 'WAIT', fairValue: 3600 } });

    const r = runDailyCheck(s, log, { '7203.T': 3700 });
    expect(r.checked).toBe(1);
    expect(r.noPrice).toEqual(['6762.T']);
    expect(r.alerts.map((a) => a.type)).toEqual(['take-profit-1', 'verdict-change']);
    expect(r.alerts[0]).toMatchObject({ ticker: '7203.T', level: 3600, shares: 100 });
    expect(s.position(toyota)).toMatchObject({ peakPrice: 3700, lastVerdict: 'WAIT' });

    // Next day: nothing new fires
    expect(runDailyCheck(s, log, { '7203.T': 3650 }).alerts).toEqual([]);
    expect(s.alerts()).toHaveLength(2);
    s.close();
  });

  it('works without a verdict log: stop-loss only', () => {
    const s = openPortfolioStore(':memory:');
    s.addPosition({ ticker: 'AAPL', account: 'taxable', buyPrice: 200, shares: 10, boughtOn: '2026-12-01' });
    // Wednesday: the weekly stop isn't checked; Friday after the New York close: it is
    expect(runDailyCheck(s, null, { AAPL: 160 }, 'manual', new Date('2026-12-09T22:00:00Z')).alerts).toEqual([]);
    const r = runDailyCheck(s, null, { AAPL: 160 }, 'manual', new Date('2026-12-11T22:00:00Z'));
    expect(r.alerts).toEqual([expect.objectContaining({ type: 'stop-loss', level: 160, shares: 10, ticker: 'AAPL' })]);
    s.close();
  });
});

describe('autoCheckIfDue', () => {
  const live = { '7203.T': { price: 3000, currency: 'JPY' } };
  const thu16jst = new Date('2026-12-10T07:00:00Z');

  it('runs once after a close, records it as automatic, then waits for the next close', () => {
    const s = openPortfolioStore(':memory:', () => thu16jst);
    s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    expect(autoCheckIfDue(s, null, live, thu16jst)?.checked).toBe(1);
    expect(s.lastCheck()).toMatchObject({ trigger: 'auto', positionsChecked: 1, alerts: 0, noPrice: [] });
    expect(autoCheckIfDue(s, null, live, new Date('2026-12-10T08:00:00Z'))).toBeNull();
    expect(autoCheckIfDue(s, null, live, new Date('2026-12-11T07:00:00Z'))?.checked).toBe(1);
    s.close();
  });

  it('skipped and not recorded without positions or without any price', () => {
    const s = openPortfolioStore(':memory:');
    expect(autoCheckIfDue(s, null, live, thu16jst)).toBeNull();
    s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    expect(autoCheckIfDue(s, null, {}, thu16jst)).toBeNull();
    expect(s.lastCheck()).toBeNull();
    s.close();
  });

  it('a manual check counts as the check for that close', () => {
    const s = openPortfolioStore(':memory:', () => thu16jst);
    s.addPosition({ ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' });
    runDailyCheck(s, null, { '7203.T': 3000 });
    expect(s.lastCheck()?.trigger).toBe('manual');
    expect(autoCheckIfDue(s, null, live, thu16jst)).toBeNull();
    s.close();
  });
});
