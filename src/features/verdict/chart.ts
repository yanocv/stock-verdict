import type { ChartDataPoint } from '@/types';

/** Price chart settings and helpers (PriceChart.tsx) */

export type Range = '1D' | '5D' | '1M' | '6M' | '1Y' | '5Y' | 'MAX';

/** Range buttons; labels are the same in every language */
export const RANGES: { label: Range; days: number | null }[] = [
  { label: '1D', days: 1 },
  { label: '5D', days: 5 },
  { label: '1M', days: 30 },
  { label: '6M', days: 180 },
  { label: '1Y', days: 365 },
  { label: '5Y', days: 365 * 5 },
  { label: 'MAX', days: null },
];

export const DEFAULT_RANGE: Range = '1Y';

/** Range buttons on the stock page (Figma 01, Stock check · wide) */
export const CHART_RANGES: readonly Range[] = ['1M', '6M', '1Y', '5Y'];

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
  const days = RANGES.find((r) => r.label === range)?.days ?? null;
  if (!data.length || days === null) {
    return data;
  }
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - days);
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
  '1D': { hour: 'numeric', minute: '2-digit', hour12: true },
  '5D': { weekday: 'short', month: 'short', day: 'numeric' },
  '1M': { month: 'short', day: 'numeric' },
  '6M': { month: 'short' },
  '1Y': { month: 'short' },
  '5Y': { year: 'numeric' },
  MAX: { year: 'numeric' },
};

export function formatXLabel(iso: string, range: Range): string {
  const d = new Date(iso);
  return range === '1D' ? d.toLocaleTimeString('en-US', X_LABEL[range]) : d.toLocaleDateString('en-US', X_LABEL[range]);
}

export function formatPointDate(iso: string, range: Range): string {
  const d = new Date(iso);
  if (range === '1D') {
    return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  }
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatVolume(volume: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact' }).format(volume);
}
