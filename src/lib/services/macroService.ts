/* eslint-disable @typescript-eslint/no-explicit-any */
import YahooFinance from 'yahoo-finance2';
import type { MacroData } from '@/types';
import type { DatedValue, IndexTrend } from '@/types/macro';
import { computeIndexTrend } from '@/lib/formulas/indexTrend';
import { lastClose, type Market } from '@/lib/markets/marketClose';
import { getMarketValueStore } from '@/lib/db/instances';
import type { MarketValueStore } from '@/lib/db/marketValueStore';

const yf = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

/**
 * Macro symbols to fetch from Yahoo Finance (no API key). Since 2026-12-10
 * the verdict uses their values at the last New York close, not live quotes
 * (CALCULATIONS §1.1), so a verdict gives the same answer all day.
 */
const MACRO_SYMBOLS = {
  vix: '^VIX',
  sp500: '^GSPC',
  nikkei225: '^N225',
  usdJpy: 'JPY=X',
  tenYearYield: '^TNX',   // US 10Y yield in % (e.g. 4.99)
  oil: 'CL=F',            // WTI Crude futures
  gold: 'GC=F',           // Gold futures
};

/**
 * Japan Ministry of Finance daily JGB yields for the current month (Shift_JIS CSV).
 * Yahoo has no reliable JGB 10Y symbol.
 */
const JGB_CSV_URL = 'https://www.mof.go.jp/jgbs/reference/interest_rate/jgbcm.csv';

/** Column of the 10-year yield in the MoF CSV (基準日, 1年 … 10年 …). */
const JGB_TEN_YEAR_COLUMN = 10;

/** The 10-year JGB yield's name in `market_values` */
export const JGB_TEN_YEAR_SERIES = 'jgb10y';

/** "R8.10.22" (Reiwa 8 = 2026) → "2026-10-22"; null for other eras. */
export function reiwaDate(era: string): string | null {
  const m = /^R(\d+)\.(\d+)\.(\d+)$/.exec(era);
  if (!m) {return null;}
  return `${2018 + Number(m[1])}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
}

/**
 * Every day's 10-year yield (%) in the MoF CSV, oldest first. Data rows start
 * with an era date such as "R8.10.22"; header and note rows don't, and days
 * without a usable 10-year value are left out.
 */
export function jgbTenYearDays(csv: string): DatedValue[] {
  const days: DatedValue[] = [];
  for (const line of csv.split(/\r?\n/)) {
    if (!/^[A-Z]\d+\.\d+\.\d+,/.test(line)) {continue;}
    const cells = line.split(',');
    const date = reiwaDate(cells[0] ?? '');
    const raw = cells[JGB_TEN_YEAR_COLUMN]?.trim();
    if (!date || !raw) {continue;} // Number('') would read as 0%
    const value = Number(raw);
    if (Number.isFinite(value) && value > -5 && value < 20) {days.push({ date, value });}
  }
  return days;
}

/** The trading day of the last Tokyo close, YYYY-MM-DD (JST = UTC+9) */
function tokyoCloseDate(now: Date): string {
  return new Date(lastClose('JP', now).getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** The Ministry's CSV, decoded, or null when it doesn't load within 8 s */
async function readJgbCsv(): Promise<string | null> {
  try {
    const res = await fetch(JGB_CSV_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {return null;}
    return new TextDecoder('shift_jis').decode(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * The 10-year JGB yield at the last Tokyo close and its day (CALCULATIONS
 * §1.1): the file's latest day on or before that close, so a rate published
 * before 15:30 waits for the close. When the file doesn't load, or has no
 * such day (it holds only the current month, so early on a month's first
 * business day it can be empty), the latest day saved from an earlier read;
 * null when there is none either (no database), and the DCF uses its fixed
 * fallback (`riskFreeRateJp`). Every read saves the file's days without
 * holding up the answer, and the database is waited for only when the file
 * has no usable day.
 */
export async function jgbTenYear(
  now: Date,
  csv: string | null,
  savedValues: () => Promise<MarketValueStore | null> = getMarketValueStore
): Promise<DatedValue | null> {
  const closeDate = tokyoCloseDate(now);
  const days = csv ? jgbTenYearDays(csv) : [];
  if (days.length > 0) {
    savedValues()
      .then((store) => store?.save(JGB_TEN_YEAR_SERIES, days))
      .catch((err: unknown) => console.error('[macro] saving the JGB yields failed:', err));
  }
  const live = days.filter((d) => d.date <= closeDate).at(-1);
  if (live) {
    return live;
  }
  try {
    const store = await savedValues();
    return store ? await store.latest(JGB_TEN_YEAR_SERIES, closeDate) : null;
  } catch {
    return null;
  }
}

/** Index trend from ~13 months of finished daily closes (today's bar is dropped until the close, CALCULATIONS §1.1). */
async function fetchIndexTrend(symbol: string, market: Market, now: Date): Promise<IndexTrend | null> {
  try {
    const period1 = new Date(now);
    period1.setDate(period1.getDate() - 400);
    const chart: any = await yf.chart(symbol, { period1, interval: '1d' as const });
    const closed = lastClose(market, now).getTime();
    const closes = (chart?.quotes ?? [])
      .filter((q: any) => new Date(q.date).getTime() <= closed)
      .map((q: any) => q.close)
      .filter((c: unknown): c is number => typeof c === 'number' && isFinite(c));
    return computeIndexTrend(closes);
  } catch {
    return null;
  }
}

/** How a symbol's value at the close is read: exchange sessions (daily bars) or 24-hour markets (hourly bars). */
type CloseKind = 'US' | 'JP' | 'round-the-clock';

const CLOSE_KIND: Record<keyof typeof MACRO_SYMBOLS, CloseKind> = {
  vix: 'US',
  sp500: 'US',
  tenYearYield: 'US',
  nikkei225: 'JP',
  usdJpy: 'round-the-clock',
  oil: 'round-the-clock',
  gold: 'round-the-clock',
};

const HOUR_MS = 3_600_000;

/**
 * A symbol's value at a close (CALCULATIONS §1.1). Daily bars are dated at the
 * session's open, so a bar counts once its session has closed: open ≤ the
 * market's last close. Hourly bars (currencies, futures) count once finished:
 * start + 1 hour ≤ the cutoff. Null when no bar qualifies.
 */
export function valueAtClose(
  quotes: readonly { date: Date | string; close: number | null | undefined }[],
  cutoff: Date,
  bars: 'daily' | 'hourly'
): number | null {
  const limit = cutoff.getTime() - (bars === 'hourly' ? HOUR_MS : 0);
  let value: number | null = null;
  let at = -Infinity;
  for (const q of quotes) {
    const t = new Date(q.date).getTime();
    if (t <= limit && t >= at && typeof q.close === 'number' && Number.isFinite(q.close)) {
      value = q.close;
      at = t;
    }
  }
  return value;
}

/** The value at the last close: New York's for US symbols and 24-hour markets, Tokyo's for the Nikkei. */
async function fetchCloseValue(symbol: string, kind: CloseKind, now: Date): Promise<number | null> {
  try {
    const hourly = kind === 'round-the-clock';
    const period1 = new Date(now.getTime() - 10 * 24 * HOUR_MS);
    const chart: any = await yf.chart(symbol, { period1, interval: hourly ? ('1h' as const) : ('1d' as const) });
    const cutoff = lastClose(kind === 'JP' ? 'JP' : 'US', now);
    return valueAtClose(chart?.quotes ?? [], cutoff, hourly ? 'hourly' : 'daily');
  } catch {
    return null;
  }
}

async function fetchQuotes(): Promise<Record<string, any>> {
  try {
    const quotes: any[] = await yf.quote(Object.values(MACRO_SYMBOLS));
    const bySymbol: Record<string, any> = {};
    for (const q of quotes) {
      bySymbol[q.symbol] = q;
    }
    return bySymbol;
  } catch {
    return {};
  }
}

/**
 * Fetches macro indicators at the last close (since 2026-12-10, CALCULATIONS
 * §1.1): VIX, S&P 500, US 10-year yield, USD/JPY, oil and gold at the last
 * New York close (16:00 ET), the Nikkei 225 at the last Tokyo close, the JGB
 * yield from the Ministry of Finance (one value per day, the last saved one
 * when the file doesn't have it: `jgbTenYear`), index trends from finished
 * daily closes. A symbol whose history can't be read falls back to its live
 * quote; a source that fails entirely is null.
 */
export async function fetchMacroData(now: Date = new Date()): Promise<MacroData> {
  const keys = Object.keys(MACRO_SYMBOLS) as (keyof typeof MACRO_SYMBOLS)[];
  const [closes, jgb, sp500Trend, nikkeiTrend] = await Promise.all([
    Promise.all(keys.map((k) => fetchCloseValue(MACRO_SYMBOLS[k], CLOSE_KIND[k], now))),
    readJgbCsv().then((csv) => jgbTenYear(now, csv)),
    fetchIndexTrend(MACRO_SYMBOLS.sp500, 'US', now),
    fetchIndexTrend(MACRO_SYMBOLS.nikkei225, 'JP', now),
  ]);
  const atClose = Object.fromEntries(keys.map((k, i) => [MACRO_SYMBOLS[k], closes[i] ?? null])) as Record<string, number | null>;
  // Live quotes only for symbols whose history failed
  const bySymbol = Object.values(atClose).some((v) => v === null) ? await fetchQuotes() : {};

  const price = (sym: string): number | null => {
    if (atClose[sym] != null) {return atClose[sym];}
    const p = bySymbol[sym]?.regularMarketPrice;
    return typeof p === 'number' && isFinite(p) ? p : null;
  };

  return {
    bojRate: null,        // BoJ rate not available without a separate API key
    fedRate: null,        // Fed rate not available without FRED API key
    usdJpy: price(MACRO_SYMBOLS.usdJpy),
    oilPrice: price(MACRO_SYMBOLS.oil),
    goldPrice: price(MACRO_SYMBOLS.gold),
    nikkei225: price(MACRO_SYMBOLS.nikkei225),
    sp500: price(MACRO_SYMBOLS.sp500),
    vix: price(MACRO_SYMBOLS.vix),
    usTenYearYield: price(MACRO_SYMBOLS.tenYearYield),
    jgbTenYearYield: jgb?.value ?? null,
    jgbTenYearYieldDate: jgb?.date ?? null,
    sp500Trend,
    nikkeiTrend,
    asOf: lastClose('US', now).toISOString(),
  };
}
