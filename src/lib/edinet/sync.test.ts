// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createEdinetStore } from '@/lib/db/edinetStore';
import type { EdinetDocument } from './client';
import { listDocuments, fetchCsvZip, secCodeOf, isAnnualReport, EdinetError } from './client';
import { syncIndex, annualFigures, checkAgainstYahoo, needsFetch, daysBack } from './sync';
import { makeZip, makeXbrlCsv } from './testFiles';
import type { FinancialHistory } from '@/types';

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

const doc = (o: Partial<EdinetDocument>): EdinetDocument => ({
  docID: 'S100AAAA', edinetCode: 'E02144', secCode: '72030', filerName: 'トヨタ自動車株式会社', ordinanceCode: '010', formCode: '030000',
  docTypeCode: '120', periodStart: '2024-04-01', periodEnd: '2025-03-31', submitDateTime: '2025-06-18 15:00', withdrawalStatus: '0', csvFlag: '1', ...o,
});

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8' } });

const csvZip = makeZip({
  'XBRL_TO_CSV/jpcrp030000-asr-001_E02144-000_2025-03-31_01_2025-06-18.csv': makeXbrlCsv([
    ['jpcrp_cor:NetSalesSummaryOfBusinessResults', 'CurrentYearDuration', 'JPY', '1000'],
    ['jpcrp_cor:ProfitLossAttributableToOwnersOfParentSummaryOfBusinessResults', 'CurrentYearDuration', 'JPY', '80'],
  ]),
});

/** A fake EDINET: Toyota's annual report filed on 2025-06-18, nothing on other days. */
function fakeEdinet(calls: string[]) {
  return async (url: string) => {
    calls.push(url);
    if (url.includes('/documents.json')) {
      const date = /date=([\d-]+)/.exec(url)?.[1];
      return json({ metadata: { status: '200', message: 'OK' }, results: date === '2025-06-18' ? [doc({}), doc({ docID: 'S100BBBB', ordinanceCode: '030', secCode: null })] : [] });
    }
    return new Response(new Uint8Array(csvZip), { headers: { 'content-type': 'application/octet-stream' } });
  };
}

describe('EDINET client', () => {
  it('maps Tokyo tickers to 5-character securities codes', async () => {
    expect(secCodeOf('7203.T')).toBe('72030');
    expect(secCodeOf('7203')).toBe('72030');
    expect(secCodeOf('285a.T')).toBe('285A0');
    expect(secCodeOf('AAPL')).toBeNull();
  });
  it('turns the JSON error bodies (HTTP 200) into errors', async () => {
    await expect(listDocuments('2025-06-18', 'k', async () => json({ StatusCode: 401, message: 'Access denied' }))).rejects.toThrow('EDINET 401');
    await expect(fetchCsvZip('S1', 'k', async () => json({ metadata: { status: '404', message: 'Not Found' } }))).rejects.toBeInstanceOf(EdinetError);
  });
  it('annual report = type 120 by a listed company, not withdrawn', async () => {
    expect(isAnnualReport(doc({}))).toBe(true);
    expect(isAnnualReport(doc({ withdrawalStatus: '2' }))).toBe(false);
    expect(isAnnualReport(doc({ docTypeCode: '160' }))).toBe(false);
    expect(isAnnualReport(doc({ secCode: null }))).toBe(false);
  });
});

describe('index sync and figures', () => {
  it('fetches each past day once, keeps listed companies only, reads and caches the figures', async () => {
    const store = createEdinetStore(testDb);
    const calls: string[] = [];
    const now = new Date('2025-06-20T03:00:00Z');
    expect(await syncIndex(store, 'k', { now, days: 5, fetchFn: fakeEdinet(calls), pauseMs: 0 })).toBe(5);
    expect(await syncIndex(store, 'k', { now, days: 5, fetchFn: fakeEdinet(calls), pauseMs: 0 })).toBe(1); // only today again
    expect((await store.latestAnnual('72030'))?.docId).toBe('S100AAAA');

    const first = await annualFigures(store, 'k', '7203.T', { fetchFn: fakeEdinet(calls), now });
    expect(first?.figures).toMatchObject({ revenue: 1000, netIncome: 80 });
    const downloads = calls.filter((u) => u.includes('type=5')).length;
    await annualFigures(store, 'k', '7203.T', { fetchFn: fakeEdinet(calls), now });
    expect(calls.filter((u) => u.includes('type=5')).length).toBe(downloads);
    expect(await annualFigures(store, 'k', '9999.T', { fetchFn: fakeEdinet(calls) })).toBeNull();
    // What the verdict reads: the latest report with saved figures, no download
    expect(await store.latestSavedAnnual('72030')).toMatchObject({ docId: 'S100AAAA', figures: { netIncome: 80 } });
    expect(await store.latestSavedAnnual('99990')).toBeNull();
  });

  it('a later list that marks the report withdrawn removes it', async () => {
    const store = createEdinetStore(testDb);
    await store.saveDay('2025-06-18', [doc({})], '2025-06-19T00:00:00Z');
    await store.saveDay('2025-06-25', [doc({ withdrawalStatus: '2' })], '2025-06-26T00:00:00Z');
    expect(await store.latestAnnual('72030')).toBeNull();
  });

  it("today's list is fetched again; a past day fetched later is final", () => {
    expect(needsFetch('2025-06-20', null)).toBe(true);
    expect(needsFetch('2025-06-20', '2025-06-20T05:00:00Z')).toBe(true);
    expect(needsFetch('2025-06-19', '2025-06-20T05:00:00Z')).toBe(false);
    expect(daysBack('2025-03-01', 2)).toEqual(['2025-03-01', '2025-02-28']);
  });
});

describe('checkAgainstYahoo', () => {
  it('agree within 1%, otherwise disagree; missing on either side is named', async () => {
    const history = {
      incomeAnnual: [{ period: '2025', endDate: '2025-03-31', revenue: 1005, netIncome: 90 }],
      balanceAnnual: [{ period: '2025', endDate: '2025-03-31', shareholderEquity: null, sharesOutstanding: 960 }],
      cashFlowAnnual: [{ period: '2025', endDate: '2025-03-31', operatingCashFlow: 120, capitalExpenditures: -70 }],
      incomeQuarterly: [], balanceQuarterly: [], cashFlowQuarterly: [],
    } as FinancialHistory;
    const figures = { standard: 'JGAAP' as const, consolidated: true, currency: 'JPY', revenue: 1000, netIncome: 80, equity: 540, operatingCashFlow: 120, capex: 70, sharesOutstanding: null, eps: null, sources: {} };
    const byField = Object.fromEntries(checkAgainstYahoo(figures, '2025-03-31', history).map((c) => [c.field, c.status]));
    expect(byField).toEqual({ revenue: 'agree', netIncome: 'disagree', equity: 'yahoo-missing', operatingCashFlow: 'agree', capex: 'agree', sharesOutstanding: 'edinet-missing' });
    // Shares 4× in Yahoo: a split after the year end, not an error
    const split = checkAgainstYahoo({ ...figures, sharesOutstanding: 240 }, '2025-03-31', history).find((c) => c.field === 'sharesOutstanding');
    expect(split?.status).toBe('split');
    expect(checkAgainstYahoo({ ...figures, sharesOutstanding: 700 }, '2025-03-31', history).find((c) => c.field === 'sharesOutstanding')?.status).toBe('disagree');
  });
});
