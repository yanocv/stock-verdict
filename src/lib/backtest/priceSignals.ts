/**
 * Price-only backtest (ENGINE_SPEC §10.3 step 6, CALCULATIONS §13). Builds
 * monthly cohorts from past prices with a price-only signal and judges them by
 * the same fixed TOPIX rules as the track record (§10.5): entry at the next
 * day's close, −20% stop on weekly closes, 0.1% per side, 6 and 12 months vs 1306.T.
 * Pure: no fetching.
 */
import { evaluateCohort, summarize, type Bar, type CohortInput, type CohortResult, type StopRule, type TrackSummary } from '@/lib/track/evaluate';

/** Closes up to and including the signal day, oldest first. */
type Signal = (closes: readonly number[]) => boolean;
/** For rank signals: a score per stock, higher = picked first. */
type Score = (closes: readonly number[]) => number | null;

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Simple moving average of the last n closes; null without n closes. */
export function sma(closes: readonly number[], n: number): number | null {
  return closes.length >= n ? mean(closes.slice(-n)) : null;
}

/** Falling = price under both its 50- and 200-day averages (same rule as the verdict card, CALCULATIONS §6.4). */
export function isFallingAt(closes: readonly number[]): boolean | null {
  const s50 = sma(closes, 50);
  const s200 = sma(closes, 200);
  const price = closes.at(-1);
  if (s50 === null || s200 === null || price === undefined) {
    return null;
  }
  return price < s50 && price < s200;
}

/** 12-1 momentum: return from 12 months (252 trading days) ago to 1 month (21 days) ago. */
export function momentum12m1(closes: readonly number[]): number | null {
  if (closes.length < 253) {
    return null;
  }
  const from = closes[closes.length - 253]!;
  const to = closes[closes.length - 22]!;
  return from > 0 ? to / from - 1 : null;
}

export interface SignalDef {
  id: string;
  /** What it picks, for the report */
  label: string;
  pick: { kind: 'filter'; test: Signal } | { kind: 'top' | 'bottom'; share: number; score: Score };
}

/** The signals tested. Every stock needs 200 closes first, so all signals start from the same stocks. */
export const PRICE_SIGNALS: SignalDef[] = [
  { id: 'all', label: 'Every stock (the universe, equal weight)', pick: { kind: 'filter', test: () => true } },
  { id: 'not-falling', label: 'Not falling (over at least one of the 50/200-day averages)', pick: { kind: 'filter', test: (c) => isFallingAt(c) === false } },
  { id: 'falling', label: 'Falling (under both averages)', pick: { kind: 'filter', test: (c) => isFallingAt(c) === true } },
  { id: 'momentum-top', label: 'Top 20% by 12-1 month momentum', pick: { kind: 'top', share: 0.2, score: momentum12m1 } },
  { id: 'momentum-bottom', label: 'Bottom 20% by 12-1 month momentum', pick: { kind: 'bottom', share: 0.2, score: momentum12m1 } },
];

/** First trading day of each month on the benchmark's calendar, from `from` (YYYY-MM) on. */
export function firstTradingDays(benchmark: readonly Bar[], from: string): string[] {
  const out: string[] = [];
  let month = '';
  for (const b of benchmark) {
    const m = b.date.slice(0, 7);
    if (m !== month) {
      month = m;
      if (m >= from) {
        out.push(b.date);
      }
    }
  }
  return out;
}

/** Closes of a stock up to and including `date`. */
function closesUpTo(bars: readonly Bar[], date: string): number[] {
  const out: number[] = [];
  for (const b of bars) {
    if (b.date > date) {
      break;
    }
    out.push(b.close);
  }
  return out;
}

/**
 * One cohort per month: on the first trading day, after the close (15:30 JST
 * = 06:30 UTC), the signal picks stocks from the closes known that day.
 * Stocks with fewer than 200 closes, or without a close that day, are skipped.
 */
export function buildCohorts(signal: SignalDef, bars: Readonly<Record<string, readonly Bar[]>>, benchmark: readonly Bar[], fromMonth: string): CohortInput[] {
  return firstTradingDays(benchmark, fromMonth).map((day, i): CohortInput => {
    const known = Object.entries(bars)
      .map(([ticker, b]) => ({ ticker, closes: closesUpTo(b, day), last: b.find((x) => x.date === day) }))
      .filter((s) => s.last && s.closes.length >= 200);
    let tickers: string[];
    if (signal.pick.kind === 'filter') {
      const test = signal.pick.test;
      tickers = known.filter((s) => test(s.closes)).map((s) => s.ticker);
    } else {
      const score = signal.pick.score;
      const scored = known.map((s) => ({ ticker: s.ticker, v: score(s.closes) })).filter((s): s is { ticker: string; v: number } => s.v !== null);
      scored.sort((a, b) => (signal.pick.kind === 'top' ? b.v - a.v : a.v - b.v));
      tickers = scored.slice(0, Math.round(scored.length * (signal.pick as { share: number }).share)).map((s) => s.ticker);
    }
    return { id: i + 1, month: day.slice(0, 7), runAt: `${day}T06:30:00.000Z`, pilot: false, engineVersionId: null, tickers };
  });
}

export interface SignalResult {
  signal: SignalDef;
  results: CohortResult[];
  summary: TrackSummary;
  /** Average number of stocks per cohort */
  avgStocks: number;
}

export function runPriceBacktest(
  bars: Readonly<Record<string, readonly Bar[]>>,
  benchmark: readonly Bar[],
  fromMonth: string,
  signals: readonly SignalDef[] = PRICE_SIGNALS
): SignalResult[] {
  return signals.map((signal) => {
    const cohorts = buildCohorts(signal, bars, benchmark, fromMonth);
    const results = cohorts.map((c) => evaluateCohort(c, bars, benchmark));
    return {
      signal,
      results,
      summary: summarize(results),
      avgStocks: cohorts.length ? mean(cohorts.map((c) => c.tickers.length)) : 0,
    };
  });
}

/** Stop rules compared on the same cohorts (CALCULATIONS §13.1). The first is the track record's fixed rule. */
export const STOP_VARIANTS: { id: string; label: string; stop: StopRule }[] = [
  { id: 'daily-15', label: '−15% under entry, daily closes (the rule until 2026-12-10)', stop: { pct: 0.15, basis: 'daily', trailing: false } },
  { id: 'daily-20', label: '−20% under entry, daily closes', stop: { pct: 0.2, basis: 'daily', trailing: false } },
  { id: 'daily-25', label: '−25% under entry, daily closes', stop: { pct: 0.25, basis: 'daily', trailing: false } },
  { id: 'weekly-15', label: '−15% under entry, weekly closes', stop: { pct: 0.15, basis: 'weekly', trailing: false } },
  { id: 'weekly-20', label: '−20% under entry, weekly closes (track-record rule since 2026-12-10)', stop: { pct: 0.2, basis: 'weekly', trailing: false } },
  { id: 'trailing-20', label: '−20% under the highest close, daily closes (trailing)', stop: { pct: 0.2, basis: 'daily', trailing: true } },
];

export interface StopResult {
  id: string;
  label: string;
  /** Average excess vs TOPIX over complete cohorts, 6 and 12 months; null = no stop */
  excess6: number | null;
  excess12: number | null;
  worstDrawdown12: number | null;
  /** Share of stock positions closed by the stop within 12 months */
  stoppedShare: number | null;
}

/**
 * Every stop variant (and no stop) on the same cohorts, built by one signal
 * (default: every stock, so the stop is judged on the whole universe).
 */
export function compareStops(
  bars: Readonly<Record<string, readonly Bar[]>>,
  benchmark: readonly Bar[],
  fromMonth: string,
  signal: SignalDef = PRICE_SIGNALS[0]!
): StopResult[] {
  const cohorts = buildCohorts(signal, bars, benchmark, fromMonth);
  const out: StopResult[] = STOP_VARIANTS.map((v) => {
    const results = cohorts.map((c) => evaluateCohort(c, bars, benchmark, v.stop));
    const s = summarize(results);
    const h12 = results.flatMap((r) => r.horizons.filter((h) => h.months === 12 && h.status === 'complete').flatMap((h) => h.stocks));
    const priced = h12.filter((x) => x.exitReason !== null);
    return {
      id: v.id,
      label: v.label,
      excess6: s.horizons.find((h) => h.months === 6)?.avgExcess ?? null,
      excess12: s.horizons.find((h) => h.months === 12)?.avgExcess ?? null,
      worstDrawdown12: s.horizons.find((h) => h.months === 12)?.worstDrawdown ?? null,
      stoppedShare: priced.length ? priced.filter((x) => x.exitReason === 'stop').length / priced.length : null,
    };
  });
  // No stop: the no-stop view of any run (identical across variants)
  const base = summarize(cohorts.map((c) => evaluateCohort(c, bars, benchmark)));
  out.push({
    id: 'none',
    label: 'No stop',
    excess6: base.horizons.find((h) => h.months === 6)?.avgExcessNoStop ?? null,
    excess12: base.horizons.find((h) => h.months === 12)?.avgExcessNoStop ?? null,
    worstDrawdown12: null,
    stoppedShare: 0,
  });
  return out;
}
