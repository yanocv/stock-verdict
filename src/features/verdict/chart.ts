import type { ChartDataPoint } from '@/types';

/** Price chart settings and helpers (PriceChart.tsx) */

/** Chart periods; no intraday (1D / 5D skipped by the owner, #37), the chart has daily closes only */
export type Range = '1M' | '6M' | 'YTD' | '1Y' | '5Y' | 'MAX';

/** Range buttons; labels are the same in every language. YTD has no fixed length (from 1 January) */
export const RANGES: { label: Range; days: number | null }[] = [
  { label: '1M', days: 30 },
  { label: '6M', days: 180 },
  { label: 'YTD', days: null },
  { label: '1Y', days: 365 },
  { label: '5Y', days: 365 * 5 },
  { label: 'MAX', days: null },
];

export const DEFAULT_RANGE: Range = '1Y';

/** Range buttons on the stock page (Figma 01, Stock check · wide) */
export const CHART_RANGES: readonly Range[] = ['1M', '6M', 'YTD', '1Y', '5Y', 'MAX'];

/** Moving averages drawn on the price chart, in sessions (the same as the trend checks, CALCULATIONS §4) */
export const AVERAGE_WINDOWS = { sma50: 50, sma200: 200 } as const;

export type PointWithAverages = ChartDataPoint & { sma50: number | null; sma200: number | null };

/**
 * Each close with its 50- and 200-session simple moving average, worked out
 * over the whole history before a range is cut, so the lines start at the left
 * edge of every range. Null until there are enough sessions.
 */
export function withAverages(data: readonly ChartDataPoint[]): PointWithAverages[] {
  const sums = { sma50: 0, sma200: 0 };
  return data.map((p, i) => {
    const out: PointWithAverages = { ...p, sma50: null, sma200: null };
    for (const key of ['sma50', 'sma200'] as const) {
      const n = AVERAGE_WINDOWS[key];
      sums[key] += p.close;
      if (i >= n) {
        sums[key] -= data[i - n]!.close;
      }
      if (i >= n - 1) {
        out[key] = sums[key] / n;
      }
    }
    return out;
  });
}

/** Most points drawn; longer histories are thinned out evenly */
export const MAX_POINTS = 400;
export const X_TICKS = 6;

/** The points inside the chosen range (an empty list when none) */
export function filterByRange<T extends { date: string }>(data: T[], range: Range, now: Date = new Date()): T[] {
  if (!data.length || range === 'MAX') {
    return data;
  }
  let cutoff: Date;
  if (range === 'YTD') {
    cutoff = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  } else {
    const days = RANGES.find((r) => r.label === range)?.days ?? 0;
    cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - days);
  }
  return data.filter((d) => new Date(d.date) >= cutoff);
}

/** Every n-th point, always keeping the last one */
export function downsample<T>(points: T[], max: number = MAX_POINTS): T[] {
  const step = Math.max(1, Math.floor(points.length / max));
  return points.filter((_, i) => i % step === 0 || i === points.length - 1);
}

/** Dates that get an x-axis label, spread evenly */
export function pickTicks(data: { date: string }[], count: number = X_TICKS): Set<string> {
  if (data.length <= count) {
    return new Set(data.map((d) => d.date));
  }
  const step = Math.floor(data.length / count);
  return new Set(data.filter((_, i) => i % step === 0).map((d) => d.date));
}

/** Change from the first close of the range */
export function changeFrom(base: number, close: number): { delta: number; pct: number; up: boolean } {
  const delta = close - base;
  return { delta, pct: base > 0 ? (delta / base) * 100 : 0, up: delta >= 0 };
}

const X_LABEL: Record<Range, Intl.DateTimeFormatOptions> = {
  '1M': { month: 'short', day: 'numeric' },
  '6M': { month: 'short' },
  YTD: { month: 'short' },
  '1Y': { month: 'short' },
  '5Y': { year: 'numeric' },
  MAX: { year: 'numeric' },
};

export function formatXLabel(iso: string, range: Range): string {
  return new Date(iso).toLocaleDateString('en-US', X_LABEL[range]);
}

export function formatPointDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatVolume(volume: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact' }).format(volume);
}

/** The chart's lines; each can be shown or hidden from the legend */
export type ChartLine = 'close' | 'sma50' | 'sma200' | 'fair';
export const CHART_LINES: readonly ChartLine[] = ['close', 'sma50', 'sma200', 'fair'];
export type VisibleLines = Record<ChartLine, boolean>;
export const ALL_LINES_ON: VisibleLines = { close: true, sma50: true, sma200: true, fair: true };

/**
 * The lines after one legend click. The last line that is on stays on, so the
 * chart is never empty (`available` leaves out lines with no data, e.g. no fair value).
 */
export function toggleLine(visible: VisibleLines, line: ChartLine, available: readonly ChartLine[] = CHART_LINES): VisibleLines {
  const next = { ...visible, [line]: !visible[line] };
  return available.some((l) => next[l]) ? next : visible;
}

/** Lowest and highest value of the lines that are on (null when none has a value) */
export function visibleExtent(
  points: readonly PointWithAverages[],
  visible: VisibleLines,
  fairValue: number | null,
): [number, number] | null {
  const values: number[] = [];
  for (const p of points) {
    for (const key of ['close', 'sma50', 'sma200'] as const) {
      const v = p[key];
      if (visible[key] && v !== null) {
        values.push(v);
      }
    }
  }
  if (visible.fair && fairValue !== null) {
    values.push(fairValue);
  }
  if (!values.length) {
    return null;
  }
  return [Math.min(...values), Math.max(...values)];
}

/** Ticks on the price axis, about this many */
export const Y_TICKS = 5;

/** Round step: 1, 2, 2.5 or 5 times a power of ten, at least the raw step */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw - 1e-9) ?? 10;
  return unit * power;
}

/**
 * Price-axis ticks on round steps that cover lo..hi (¥2,500 / ¥3,000 / ¥3,500),
 * the axis running from the first to the last tick. Never below zero. A flat
 * line (lo = hi) gets ±5% around it.
 */
export function niceTicks(lo: number, hi: number, count: number = Y_TICKS): { ticks: number[]; step: number } {
  if (hi <= lo) {
    const half = Math.max(Math.abs(lo) * 0.05, 1);
    lo -= half;
    hi += half;
  }
  const step = niceStep((hi - lo) / Math.max(1, count - 1));
  const start = Math.max(0, Math.floor(lo / step) * step);
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) {
    ticks.push(Number(v.toFixed(10)));
  }
  return { ticks, step };
}

/** Decimals the axis labels need for this step (0 for 500, 1 for 2.5 → 2 when not whole tenths) */
export function stepDecimals(step: number): number {
  for (let d = 0; d < 4; d += 1) {
    if (Math.abs(Math.round(step * 10 ** d) - step * 10 ** d) < 1e-6) {
      return d;
    }
  }
  return 4;
}
