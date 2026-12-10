import { describe, it, expect } from 'vitest';
import { formatEdinetCheck } from './report';

describe('formatEdinetCheck', () => {
  it('counts per figure, lists disagreements largest first, names unread figures and companies', () => {
    const figures = { standard: 'JGAAP' as const, consolidated: true, currency: 'JPY', revenue: 1000, netIncome: 80, equity: null, operatingCashFlow: null, capex: null, sharesOutstanding: null, eps: null, sources: {} };
    const md = formatEdinetCheck([
      {
        ticker: '7203.T', name: 'Toyota', periodEnd: '2025-03-31', docId: 'S1', figures,
        checks: [
          { field: 'revenue', edinet: 1000, yahoo: 1100, diff: 0.1, status: 'disagree' },
          { field: 'netIncome', edinet: 80, yahoo: 40, diff: -0.5, status: 'disagree' },
          { field: 'equity', edinet: null, yahoo: 500, diff: null, status: 'edinet-missing' },
        ],
      },
      { ticker: '9999.T', name: 'Nobody', periodEnd: null, docId: null, figures: null, checks: [], error: 'EDINET 404: Not Found' },
    ], '2026-12-10T00:00:00Z');
    expect(md).toContain('| revenue | 0 | 1 | 0 | 0 | 0 |');
    expect(md.indexOf('netIncome | 80')).toBeLessThan(md.indexOf('revenue | 1,000'));
    expect(md).toContain('-50.0%');
    expect(md).toContain('- 7203.T Toyota (JGAAP): equity');
    expect(md).toContain('- 9999.T Nobody: EDINET 404: Not Found');
  });
});
