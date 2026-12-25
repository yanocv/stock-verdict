import type { EdinetStore, EdinetFiling } from '@/lib/db/edinetStore';
import type { FinancialHistory, FinancialPeriod } from '@/types';
import { listDocuments, fetchCsvZip, secCodeOf, EdinetError, type FetchFn } from './client';
import { readZip } from './zip';
import { parseXbrlCsv, extractFigures, mainReportCsv, type EdinetFigures } from './xbrlCsv';

/** Days of document lists kept up to date: an annual report is filed within 3 months of the year end, so 400 days covers every company's latest one. */
export const INDEX_DAYS = 400;
/** Pause between EDINET requests (the spec sets no number; 429 means slow down). */
export const REQUEST_PAUSE_MS = 1000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** YYYY-MM-DD in Japan time. */
export function jstDate(d: Date): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** Days from `today` back, newest first. */
export function daysBack(today: string, days: number): string[] {
  const out: string[] = [];
  const t = Date.parse(`${today}T00:00:00Z`);
  for (let i = 0; i < days; i++) {
    out.push(new Date(t - i * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

/** A day's list is final once it was fetched on a later (Japan) day; today's is fetched again. */
export function needsFetch(fileDate: string, fetchedAt: string | null): boolean {
  return fetchedAt == null || jstDate(new Date(fetchedAt)) <= fileDate;
}

export interface SyncOptions {
  now?: Date;
  days?: number;
  fetchFn?: FetchFn;
  pauseMs?: number;
  onProgress?: (done: number, total: number) => void;
}

/** Brings the local index of filings up to date. Returns the number of day lists fetched. */
export async function syncIndex(store: EdinetStore, key: string, opts: SyncOptions = {}): Promise<number> {
  const now = opts.now ?? new Date();
  const pause = opts.pauseMs ?? REQUEST_PAUSE_MS;
  const days = daysBack(jstDate(now), opts.days ?? INDEX_DAYS);
  const fetchedAt = await Promise.all(days.map((d) => store.dayFetchedAt(d)));
  const todo = days.filter((d, i) => needsFetch(d, fetchedAt[i] ?? null));
  let done = 0;
  for (const date of todo) {
    let docs;
    try {
      docs = await listDocuments(date, key, opts.fetchFn);
    } catch (err) {
      if (err instanceof EdinetError && err.status === 429) {
        await sleep(pause * 60);
        docs = await listDocuments(date, key, opts.fetchFn);
      } else {
        throw err;
      }
    }
    await store.saveDay(date, docs, now.toISOString());
    done++;
    opts.onProgress?.(done, todo.length);
    if (pause > 0) {
      await sleep(pause);
    }
  }
  return done;
}

/** The latest annual report's figures for a Tokyo ticker: from the local cache, else downloaded and read. */
export async function annualFigures(
  store: EdinetStore,
  key: string,
  ticker: string,
  opts: { fetchFn?: FetchFn; now?: Date } = {}
): Promise<{ filing: EdinetFiling; figures: EdinetFigures } | null> {
  const sec = secCodeOf(ticker);
  const filing = sec ? await store.latestAnnual(sec) : null;
  if (!filing || !filing.csv) {
    return null;
  }
  const cached = await store.figures(filing.docId);
  // Figures saved before the 5-year table was read (2026-12-10) are read again
  if (cached?.history) {
    return { filing, figures: cached };
  }
  const csv = mainReportCsv(readZip(await fetchCsvZip(filing.docId, key, opts.fetchFn)));
  if (!csv) {
    return null;
  }
  const figures = extractFigures(parseXbrlCsv(csv));
  await store.saveFigures(filing.docId, figures, (opts.now ?? new Date()).toISOString());
  return { filing, figures };
}

/** 'split': shares differ by a whole ratio (2, 3, 4, 5, 10…): a stock split after the year end (EDINET counts before it, Yahoo after) */
export type CheckStatus = 'agree' | 'disagree' | 'split' | 'yahoo-missing' | 'edinet-missing';

export interface FigureCheck {
  field: 'revenue' | 'netIncome' | 'equity' | 'operatingCashFlow' | 'capex' | 'sharesOutstanding';
  edinet: number | null;
  yahoo: number | null;
  /** (Yahoo − EDINET) ÷ |EDINET| */
  diff: number | null;
  status: CheckStatus;
}

/** Agree within 1% (DATA_PLAN §3). */
export const AGREE_WITHIN = 0.01;

/** A whole split ratio (≥ 2, or its inverse for a reverse split) within 1%. */
export function isSplitRatio(ratio: number): boolean {
  if (!(ratio > 0)) {
    return false;
  }
  const r = ratio >= 1 ? ratio : 1 / ratio;
  return r >= 1.9 && Math.abs(r - Math.round(r)) / Math.round(r) <= AGREE_WITHIN;
}

/** Yahoo's annual period for the same fiscal year end (±20 days). */
function samePeriod(periods: FinancialPeriod[], periodEnd: string): FinancialPeriod | null {
  const t = Date.parse(periodEnd);
  return periods.find((p) => Math.abs(Date.parse(p.endDate) - t) <= 20 * 86_400_000) ?? null;
}

/** EDINET's figures vs Yahoo's annual statements for the same fiscal year. */
export function checkAgainstYahoo(figures: EdinetFigures, periodEnd: string, history: FinancialHistory): FigureCheck[] {
  const income = samePeriod(history.incomeAnnual, periodEnd);
  const balance = samePeriod(history.balanceAnnual, periodEnd);
  const cash = samePeriod(history.cashFlowAnnual, periodEnd);
  const capex = cash?.capitalExpenditures;
  const pairs: [FigureCheck['field'], number | null, number | null | undefined][] = [
    ['revenue', figures.revenue, income?.revenue],
    ['netIncome', figures.netIncome, income?.netIncome],
    ['equity', figures.equity, balance?.shareholderEquity],
    ['operatingCashFlow', figures.operatingCashFlow, cash?.operatingCashFlow],
    ['capex', figures.capex, capex == null ? null : Math.abs(capex)],
    ['sharesOutstanding', figures.sharesOutstanding, balance?.sharesOutstanding],
  ];
  return pairs.map(([field, edinet, y]) => {
    const yahoo = y ?? null;
    if (edinet == null) {
      return { field, edinet, yahoo, diff: null, status: 'edinet-missing' };
    }
    if (yahoo == null) {
      return { field, edinet, yahoo, diff: null, status: 'yahoo-missing' };
    }
    const diff = edinet === 0 ? (yahoo === 0 ? 0 : Infinity) : (yahoo - edinet) / Math.abs(edinet);
    if (Math.abs(diff) <= AGREE_WITHIN) {
      return { field, edinet, yahoo, diff, status: 'agree' };
    }
    return { field, edinet, yahoo, diff, status: field === 'sharesOutstanding' && isSplitRatio(yahoo / edinet) ? 'split' : 'disagree' };
  });
}
