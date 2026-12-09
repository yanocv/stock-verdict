// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { openPortfolioStore } from '@/lib/db/portfolioStore';
import type { StoredVerdict, VerdictLog } from '@/lib/db/verdictLog';
import { runDailyCheck } from './runDailyCheck';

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
    const r = runDailyCheck(s, null, { AAPL: 160 });
    expect(r.alerts).toEqual([expect.objectContaining({ type: 'stop-loss', level: 170, shares: 10, ticker: 'AAPL' })]);
    s.close();
  });
});
