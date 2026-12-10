/**
 * TOPIX track record (ENGINE_SPEC §10.5, rules fixed 2026-11-30;
 * CALCULATIONS §12). Pure: judges monthly cohorts of screener BUYs against
 * TOPIX from daily adjusted closes. No fetching, no database.
 */

export const TRACK_RULES = {
  /** Stop from the entry close: 20% on weekly closes since 2026-12-10 (dated change, ENGINE_SPEC §10.5); 15% on daily closes before */
  stopPct: 0.2,
  stopBasis: 'weekly' as 'daily' | 'weekly',
  /** Cost per trade per side (buy and sell) */
  costPerSide: 0.001,
  holdMonths: [6, 12] as const,
  /** TOPIX total-return proxy: dividend-adjusted closes of the NEXT FUNDS TOPIX ETF */
  benchmark: '1306.T',
  /** No conclusion before this many cohorts finished their 12-month hold … */
  minCompleteCohorts: 12,
  /** … and this many BUYs in total */
  minBuys: 30,
};

export interface Bar {
  /** YYYY-MM-DD */
  date: string;
  /** Dividend- and split-adjusted close */
  close: number;
}

export interface CohortInput {
  id: number;
  /** YYYY-MM (Tokyo time) */
  month: string;
  /** When the screener ran (ISO) */
  runAt: string;
  pilot: boolean;
  engineVersionId: number | null;
  tickers: string[];
}

export type ExitReason = 'held' | 'stop' | 'delisted' | 'to-date';

export interface StockResult {
  ticker: string;
  /** Net of costs; null when there was no price at entry */
  ret: number | null;
  retNoStop: number | null;
  exitReason: ExitReason | null;
  exitDate: string | null;
}

export interface HorizonResult {
  months: number;
  status: 'complete' | 'in-progress' | 'not-started';
  /** Last date counted: the exit date, or the latest close while in progress */
  endDate: string | null;
  basket: number | null;
  basketNoStop: number | null;
  benchmark: number | null;
  /** basket − benchmark */
  excess: number | null;
  excessNoStop: number | null;
  /** Worst fall of the equal-weight basket from its high, stops included (gross of costs) */
  maxDrawdown: number | null;
  stocks: StockResult[];
}

export interface CohortResult {
  cohort: CohortInput;
  /** Run on or before the month's first trading day (as the rules require) */
  onSchedule: boolean;
  /** Entry = next trading day's close after the run; null until that close exists */
  entryDate: string | null;
  horizons: HorizonResult[];
}

/** Tokyo date (YYYY-MM-DD) of an instant. */
export const tokyoDate = (iso: string): string => new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10);

/** Same day n months later, clipped to the month's end (2027-01-31 + 1 → 2027-02-28). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

const firstOnOrAfter = (bars: readonly Bar[], date: string) => bars.find((b) => b.date >= date) ?? null;

/**
 * How the stop is checked. The track record always uses the fixed rule
 * (20% under the entry close, weekly closes); other rules exist only for the
 * backtest's stop comparison (CALCULATIONS §13.1).
 */
export interface StopRule {
  pct: number;
  /** 'weekly': checked only on the last trading day of each week */
  basis: 'daily' | 'weekly';
  /** Level follows the highest close since entry instead of the entry close */
  trailing: boolean;
}

export const TRACK_STOP: StopRule = { pct: TRACK_RULES.stopPct, basis: TRACK_RULES.stopBasis, trailing: false };

/** Monday-based week number, to find the last trading day of each week. */
const weekOf = (date: string) => Math.floor((Date.parse(`${date}T00:00:00Z`) / 86_400_000 + 3) / 7);

/** Value of one stock from entry: stop applied or not; costs added at the end. */
function stockPath(bars: readonly Bar[], entryDate: string, endTarget: string, benchLast: string, stop: StopRule | null) {
  const entryIndex = bars.findIndex((b) => b.date >= entryDate);
  const entry = entryIndex >= 0 ? bars[entryIndex]! : null;
  if (!entry) {
    return null;
  }
  let high = entry.close;
  const path = new Map<string, number>();
  let exit: Bar = entry;
  let reason: ExitReason = 'to-date';
  for (let i = entryIndex + 1; i < bars.length; i++) {
    const b = bars[i]!;
    path.set(b.date, b.close / entry.close);
    exit = b;
    high = Math.max(high, b.close);
    const checkToday = stop !== null && (stop.basis === 'daily' || i === bars.length - 1 || weekOf(bars[i + 1]!.date) !== weekOf(b.date));
    if (stop && checkToday && b.close <= (stop.trailing ? high : entry.close) * (1 - stop.pct)) {
      reason = 'stop';
      break;
    }
    if (b.date >= endTarget) {
      reason = 'held';
      break;
    }
  }
  // Price history ended before the benchmark's: delisted or taken over → last traded price
  if (reason === 'to-date' && exit.date < benchLast) {
    reason = 'delisted';
  }
  const c = TRACK_RULES.costPerSide;
  const ret = ((exit.close / entry.close) * (1 - c)) / (1 + c) - 1;
  return { ret, reason, exitDate: exit.date, path, stopped: reason === 'stop' || reason === 'delisted', exitValue: exit.close / entry.close };
}

export function evaluateCohort(
  cohort: CohortInput,
  bars: Readonly<Record<string, readonly Bar[]>>,
  benchmarkBars: readonly Bar[],
  stop: StopRule = TRACK_STOP
): CohortResult {
  const runDay = tokyoDate(cohort.runAt);
  const firstTradingDay = benchmarkBars.find((b) => b.date.slice(0, 7) === cohort.month)?.date ?? null;
  // Unknown yet (no bar this month so far) counts as on schedule
  const onSchedule = firstTradingDay === null || runDay <= firstTradingDay;
  const entryBar = benchmarkBars.find((b) => b.date > runDay) ?? null;
  const benchLast = benchmarkBars.at(-1)?.date ?? '';

  const horizons = TRACK_RULES.holdMonths.map((months): HorizonResult => {
    const empty: HorizonResult = {
      months, status: 'not-started', endDate: null, basket: null, basketNoStop: null, benchmark: null,
      excess: null, excessNoStop: null, maxDrawdown: null,
      stocks: cohort.tickers.map((ticker) => ({ ticker, ret: null, retNoStop: null, exitReason: null, exitDate: null })),
    };
    if (!entryBar || cohort.tickers.length === 0) {
      return empty;
    }
    const endTarget = addMonths(entryBar.date, months);
    const benchExit = firstOnOrAfter(benchmarkBars, endTarget) ?? benchmarkBars.at(-1)!;
    const complete = benchExit.date >= endTarget;

    const withStop = cohort.tickers.map((t) => stockPath(bars[t] ?? [], entryBar.date, endTarget, benchLast, stop));
    const noStop = cohort.tickers.map((t) => stockPath(bars[t] ?? [], entryBar.date, endTarget, benchLast, null));
    const priced = withStop.filter((x) => x !== null);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const basket = mean(priced.map((x) => x.ret));
    const basketNoStop = mean(noStop.filter((x) => x !== null).map((x) => x.ret));
    const benchmark = benchExit.close / entryBar.close - 1;

    // Basket value day by day on the benchmark's calendar (a stopped stock stays flat)
    let peak = 1;
    let maxDrawdown = 0;
    const last = new Map<number, number>();
    for (const b of benchmarkBars) {
      if (b.date <= entryBar.date || b.date > benchExit.date) {
        continue;
      }
      const values = priced.map((x, i) => {
        const v = x.path.get(b.date) ?? (b.date > x.exitDate ? x.exitValue : last.get(i) ?? 1);
        last.set(i, v);
        return v;
      });
      const value = values.reduce((a, v) => a + v, 0) / values.length;
      peak = Math.max(peak, value);
      maxDrawdown = Math.max(maxDrawdown, 1 - value / peak);
    }

    return {
      months,
      status: complete ? 'complete' : 'in-progress',
      endDate: benchExit.date,
      basket,
      basketNoStop,
      benchmark,
      excess: basket === null ? null : basket - benchmark,
      excessNoStop: basketNoStop === null ? null : basketNoStop - benchmark,
      maxDrawdown: priced.length ? maxDrawdown : null,
      stocks: cohort.tickers.map((ticker, i) => ({
        ticker,
        ret: withStop[i]?.ret ?? null,
        retNoStop: noStop[i]?.ret ?? null,
        exitReason: withStop[i]?.reason ?? null,
        exitDate: withStop[i]?.exitDate ?? null,
      })),
    };
  });

  return { cohort, onSchedule, entryDate: entryBar?.date ?? null, horizons };
}

export interface HorizonSummary {
  months: number;
  completeCohorts: number;
  /** Average of (basket − TOPIX) over complete cohorts, stops included */
  avgExcess: number | null;
  avgExcessNoStop: number | null;
  /** Share of complete cohorts whose basket beat TOPIX */
  beatShare: number | null;
  worstDrawdown: number | null;
}

export interface TrackSummary {
  /** Cohorts that count: not pilot, on schedule */
  counted: number;
  buys: number;
  /** Counted months whose run found no BUY */
  emptyMonths: number;
  horizons: HorizonSummary[];
  /** 'preliminary' until 12 cohorts finished 12 months and 30 BUYs; then the rules' verdict */
  judgement: 'preliminary' | 'works' | 'does-not-work';
}

/** Summary over counted cohorts (optionally one engine version). */
export function summarize(results: readonly CohortResult[]): TrackSummary {
  const counted = results.filter((r) => !r.cohort.pilot && r.onSchedule);
  const withBuys = counted.filter((r) => r.cohort.tickers.length > 0);
  const horizons = TRACK_RULES.holdMonths.map((months): HorizonSummary => {
    const done = withBuys.map((r) => r.horizons.find((h) => h.months === months)!).filter((h) => h.status === 'complete' && h.excess !== null);
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    return {
      months,
      completeCohorts: done.length,
      avgExcess: avg(done.map((h) => h.excess!)),
      avgExcessNoStop: avg(done.filter((h) => h.excessNoStop !== null).map((h) => h.excessNoStop!)),
      beatShare: done.length ? done.filter((h) => h.excess! > 0).length / done.length : null,
      worstDrawdown: done.length ? Math.max(...done.map((h) => h.maxDrawdown ?? 0)) : null,
    };
  });
  const buys = withBuys.reduce((n, r) => n + r.cohort.tickers.length, 0);
  const h12 = horizons.find((h) => h.months === 12)!;
  const ready = h12.completeCohorts >= TRACK_RULES.minCompleteCohorts && buys >= TRACK_RULES.minBuys;
  const works = horizons.every((h) => h.avgExcess !== null && h.avgExcess > 0);
  return {
    counted: counted.length,
    buys,
    emptyMonths: counted.length - withBuys.length,
    horizons,
    judgement: !ready ? 'preliminary' : works ? 'works' : 'does-not-work',
  };
}
