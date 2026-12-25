// @vitest-environment node
import { describe, expect, it, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createSecStore } from '@/lib/db/secStore';
import { annualValues, secAnnualFigures, type CompanyFacts, type SecFact } from './facts';
import { cikFor, isUsTicker } from './client';
import { secFilingFor, SEC_FIGURES_MAX_AGE_MS } from './load';

let testDb: Db;
beforeAll(async () => {
  testDb = await openTestDb();
}, DB_HOOK_TIMEOUT);
afterAll(async () => {
  await testDb.close();
});
beforeEach(async () => {
  await resetTestDb(testDb);
}, DB_HOOK_TIMEOUT);

const year = (end: string, val: number, over: Partial<SecFact> = {}): SecFact => {
  const start = new Date(Date.parse(end) - 364 * 86_400_000).toISOString().slice(0, 10);
  return { start, end, val, form: '10-K', filed: `${end.slice(0, 4)}-11-01`, accn: `acc-${end}`, ...over };
};
const instant = (end: string, val: number): SecFact => ({ end, val, form: '10-K', filed: `${end.slice(0, 4)}-11-01`, accn: `acc-${end}` });

/** Apple-like: fiscal years ending late September (52/53 weeks), quarters mixed in */
function apple(): CompanyFacts {
  return {
    cik: 320193,
    facts: {
      dei: { EntityCommonStockSharesOutstanding: { units: { shares: [{ end: '2026-10-23', val: 14_532_182_000, form: '10-K', filed: '2026-11-03', accn: 'a' }] } } },
      'us-gaap': {
        NetIncomeLoss: {
          units: {
            USD: [
              year('2022-09-24', 99_803e6), year('2023-09-30', 96_995e6), year('2024-09-28', 93_736e6), year('2025-09-27', 112_010e6),
              year('2026-09-26', 132_175e6, { accn: '0000320193-26-000026', filed: '2026-11-03' }),
              // a quarter (10-Q) and an older filing of the same year (restated later): ignored / replaced
              { start: '2026-03-29', end: '2026-06-27', val: 29_789e6, form: '10-Q', filed: '2026-07-31', accn: 'q' },
              year('2025-09-27', 111_000e6, { filed: '2025-10-31' }),
              year('2021-09-25', 94_680e6),
            ],
          },
        },
        RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [year('2026-09-26', 478_834e6), year('2025-09-27', 416_161e6)] } },
        StockholdersEquity: { units: { USD: [instant('2026-09-26', 112_093e6), instant('2025-09-27', 73_733e6), instant('2024-09-28', 56_950e6)] } },
        NetCashProvidedByUsedInOperatingActivities: { units: { USD: [year('2026-09-26', 145_097e6)] } },
        PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: [year('2026-09-26', 9_041e6)] } },
        EarningsPerShareBasic: { units: { 'USD/shares': [year('2026-09-26', 9.01)] } },
      },
    },
  };
}

describe('SEC company facts → annual figures', () => {
  it('annual values: 10-K full years only, latest filing wins', async () => {
    const v = annualValues(apple(), 'NetIncomeLoss', 'USD', 'duration');
    expect(v.get('2025-09-27')?.val).toBe(112_010e6);
    expect(v.has('2026-06-27')).toBe(false);
  });

  it('latest year with four before it, the year ends as filed; ROE on average equity', async () => {
    const f = secAnnualFigures(apple())!;
    expect(f.periodEnd).toBe('2026-09-26');
    expect(f.docId).toBe('0000320193-26-000026');
    expect(f.figures).toMatchObject({
      standard: 'USGAAP', consolidated: true, currency: 'USD',
      revenue: 478_834e6, netIncome: 132_175e6, equity: 112_093e6, operatingCashFlow: 145_097e6, capex: 9_041e6, eps: 9.01,
      sharesOutstanding: 14_532_182_000,
    });
    expect(f.figures.sources.netIncome).toBe('us-gaap:NetIncomeLoss');
    expect(f.figures.history?.map((y) => [y.yearsBack, y.periodEnd, y.netIncome])).toEqual([
      [0, '2026-09-26', 132_175e6], [1, '2025-09-27', 112_010e6], [2, '2024-09-28', 93_736e6], [3, '2023-09-30', 96_995e6], [4, '2022-09-24', 99_803e6],
    ]);
    expect(f.figures.history?.[0]?.roe).toBeCloseTo(132_175 / ((112_093 + 73_733) / 2), 6);
    expect(f.figures.history?.[2]?.roe).toBeCloseTo(93_736 / 56_950, 6); // no opening equity: closing alone
  });

  it('AT&T: only the total including minority interests → total minus MinorityInterest; never the total alone', async () => {
    const att = (minority: boolean): CompanyFacts => ({
      cik: 732717,
      facts: {
        'us-gaap': {
          NetIncomeLoss: { units: { USD: [year('2025-12-31', 12_000e6)] } },
          StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest: { units: { USD: [instant('2025-12-31', 126_491e6)] } },
          ...(minority ? { MinorityInterest: { units: { USD: [instant('2025-12-31', 15_958e6)] } } } : {}),
        },
      },
    });
    expect(secAnnualFigures(att(true))?.figures.equity).toBe(110_533e6);
    expect(secAnnualFigures(att(false))?.figures.equity).toBeNull();
  });

  it('Visa: total equity only, no minority share of profit → the total is owners\' equity', () => {
    const visa = (profitLoss: number): CompanyFacts => ({
      cik: 1403161,
      facts: {
        'us-gaap': {
          NetIncomeLoss: { units: { USD: [year('2026-09-30', 23_504e6)] } },
          ProfitLoss: { units: { USD: [year('2026-09-30', profitLoss)] } },
          StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest: { units: { USD: [instant('2026-09-30', 36_111e6)] } },
        },
      },
    });
    expect(secAnnualFigures(visa(23_504e6))?.figures.equity).toBe(36_111e6);
    expect(secAnnualFigures(visa(24_500e6))?.figures.equity).toBeNull(); // a real minority share: unknown
  });

  it('null without a 10-K (foreign filers: 20-F, IFRS)', async () => {
    expect(secAnnualFigures({ cik: 1, facts: { 'ifrs-full': {} } })).toBeNull();
  });
});

describe('SEC client', () => {
  it('US tickers only', async () => {
    expect(isUsTicker('AAPL')).toBe(true);
    expect(isUsTicker('BRK.B')).toBe(true);
    expect(isUsTicker('7203.T')).toBe(false);
    expect(isUsTicker('7203')).toBe(false);
    expect(isUsTicker('BRK-B')).toBe(true);
    expect(isUsTicker('285A.T')).toBe(false);
    expect(isUsTicker('VOD.L')).toBe(false);
    expect(isUsTicker('SAP.DE')).toBe(false);
    expect(isUsTicker('RY.TO')).toBe(false);
    expect(isUsTicker('^GSPC')).toBe(false);
  });

  it('finds the company number by exact ticker', async () => {
    const fake = async () =>
      new Response(JSON.stringify({ hits: { hits: [{ _id: '2055', _source: { tickers: 'AAPLX' } }, { _id: '320193', _source: { tickers: 'AAPL' } }] } }));
    expect(await cikFor('aapl', fake)).toBe(320193);
    expect(await cikFor('MSFT', fake)).toBeNull();
  });
});

describe('secFilingFor: cache', () => {
  it('fetches once, reuses for 7 days, refetches after; keeps stale figures when SEC fails', async () => {
    const store = createSecStore(testDb);
    const calls: string[] = [];
    let fail = false;
    const fetchFn = async (url: string) => {
      calls.push(url);
      if (fail) {
        return new Response('busy', { status: 503 });
      }
      return url.includes('efts')
        ? new Response(JSON.stringify({ hits: { hits: [{ _id: '320193', _source: { tickers: 'AAPL' } }] } }))
        : new Response(JSON.stringify(apple()));
    };
    const now = new Date('2026-12-10T00:00:00Z');
    expect((await secFilingFor('AAPL', store, { fetchFn, now }))?.periodEnd).toBe('2026-09-26');
    await secFilingFor('AAPL', store, { fetchFn, now: new Date(now.getTime() + 86_400_000) });
    expect(calls).toHaveLength(2); // lookup + facts, then the cache
    const later = new Date(now.getTime() + SEC_FIGURES_MAX_AGE_MS + 1);
    fail = true;
    expect((await secFilingFor('AAPL', store, { fetchFn, now: later }))?.periodEnd).toBe('2026-09-26');
    expect(calls).toHaveLength(3);
    expect(await secFilingFor('7203.T', store, { fetchFn, now })).toBeNull();
  });
});
