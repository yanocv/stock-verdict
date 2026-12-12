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

/** Most points drawn; longer histories are thinned out evenly */
export const MAX_POINTS = 400;
export const X_TICKS = 6;

export const CHART_COLORS = {
  up: '#22c55e',
  down: '#ef4444',
  upFade: 'rgba(34,197,94,0)',
  downFade: 'rgba(239,68,68,0)',
  grid: 'rgba(148,163,184,0.12)',
  axis: '#475569',
  inactive: '#64748b',
  dotRing: '#0f172a',
} as const;

/** The points inside the chosen range (an empty list when none) */
export function filterByRange(data: ChartDataPoint[], range: Range, now: Date = new Date()): ChartDataPoint[] {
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
  '6M': { month: 'short', year: '2-digit' },
  '1Y': { month: 'short', year: '2-digit' },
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
