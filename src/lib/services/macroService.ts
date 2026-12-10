/* eslint-disable @typescript-eslint/no-explicit-any */
import YahooFinance from 'yahoo-finance2';
import type { MacroData } from '@/types';
import type { IndexTrend } from '@/types/macro';
import { computeIndexTrend } from '@/lib/formulas/indexTrend';
import { lastClose, type Market } from '@/lib/markets/marketClose';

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

/** "R8.10.22" (Reiwa 8 = 2026) → "2026-10-22"; null for other eras. */
export function reiwaDate(era: string): string | null {
  const m = /^R(\d+)\.(\d+)\.(\d+)$/.exec(era);
  if (!m) {return null;}
  return `${2018 + Number(m[1])}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
}

/**
 * Latest 10-year yield (%) from the MoF CSV. Data rows start with an era date
 * such as "R8.10.22"; header and note rows don't. With `onOrBefore`
 * (YYYY-MM-DD), later rows are skipped, so the yield is the one at the last
 * Tokyo close (CALCULATIONS §1.1). Returns null when no row has a usable
 * value (e.g. on the first business day of a month).
 */
export function parseJgbTenYear(csv: string, onOrBefore?: string): number | null {
  const rows = csv.split(/\r?\n/).filter((line) => /^[A-Z]\d+\.\d+\.\d+,/.test(line));
  for (let i = rows.length - 1; i >= 0; i--) {
    const cells = rows[i]!.split(',');
    const date = reiwaDate(cells[0] ?? '');
    if (onOrBefore && date && date > onOrBefore) {continue;}
    const raw = cells[JGB_TEN_YEAR_COLUMN]?.trim();
    if (!raw) {continue;} // Number('') would read as 0%
    const value = Number(raw);
    if (Number.isFinite(value) && value > -5 && value < 20) {return value;}
  }
  return null;
}

async function fetchJgbTenYear(now: Date): Promise<number | null> {
  try {
    const res = await fetch(JGB_CSV_URL, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) {return null;}
    const csv = new TextDecoder('shift_jis').decode(await res.arrayBuffer());
    // Trading date of the last Tokyo close (JST = UTC+9)
    const tokyoDate = new Date(lastClose('JP', now).getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
    return parseJgbTenYear(csv, tokyoDate);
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
 * yield from the Ministry of Finance (one value per day), index trends from
 * finished daily closes. A symbol whose history can't be read falls back to
 * its live quote; a source that fails entirely is null.
 */
export async function fetchMacroData(now: Date = new Date()): Promise<MacroData> {
  const keys = Object.keys(MACRO_SYMBOLS) as (keyof typeof MACRO_SYMBOLS)[];
  const [closes, jgbTenYearYield, sp500Trend, nikkeiTrend] = await Promise.all([
    Promise.all(keys.map((k) => fetchCloseValue(MACRO_SYMBOLS[k], CLOSE_KIND[k], now))),
    fetchJgbTenYear(now),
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
    jgbTenYearYield,
    sp500Trend,
    nikkeiTrend,
    asOf: lastClose('US', now).toISOString(),
  };
}
