/**
 * Display formatting shared by every screen. Pure and client-safe.
 * Missing values (null, undefined, NaN) show as a dash, never as 0.
 * Numbers use the browser's locale; the app language only changes the words.
 */

export const DASH = '—';

const missing = (v: number | null | undefined): v is null | undefined => v == null || !Number.isFinite(v);

type MoneyOptions = {
  /** Most decimals; default 0 for yen, 2 for other currencies */
  max?: number;
  /** Fewest decimals; default the same as max */
  min?: number;
  /** 1.2K, 3.4M (chart axes) */
  compact?: boolean;
};

/** Money in the stock's own currency: ¥1,234 or $12.34 */
export function formatMoney(value: number | null | undefined, currency: string, opts: MoneyOptions = {}): string {
  if (missing(value)) {
    return DASH;
  }
  const code = currency || 'USD';
  const max = opts.max ?? (code === 'JPY' ? 0 : 2);
  const min = Math.min(opts.min ?? max, max);
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: min,
    maximumFractionDigits: max,
    ...(opts.compact ? { notation: 'compact', compactDisplay: 'short' } : {}),
  }).format(value);
}

/** Per-share amounts that can be fractions of a yen (dividends, EPS): ¥15.67, ¥120 */
export function formatPerShare(value: number | null | undefined, currency: string): string {
  return formatMoney(value, currency, { max: 2, min: 0 });
}

/** Large amounts in statements: ¥1.23T, $456.00M */
export function formatBigMoney(value: number | null | undefined, currency: string): string {
  if (missing(value)) {
    return DASH;
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const symbol = currency === 'JPY' ? '¥' : '$';
  const units: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M']];
  for (const [size, unit] of units) {
    if (abs >= size) {
      return `${sign}${symbol}${(abs / size).toFixed(2)}${unit}`;
    }
  }
  return `${sign}${symbol}${abs.toLocaleString()}`;
}

/** A plain number with fixed decimals and thousands separators: 1,234.56 */
export function formatNumber(value: number | null | undefined, decimals = 2): string {
  return missing(value) ? DASH : value.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** A value already in percent: 12.3% */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  return missing(value) ? DASH : `${value.toFixed(digits)}%`;
}

/** A change already in percent, always signed: +1.23% / −1.23% */
export function formatSignedPercent(value: number | null | undefined, digits = 2): string {
  if (missing(value)) {
    return DASH;
  }
  return `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(digits)}%`;
}

/** A ratio shown as percent: 0.123 → 12.3% */
export function formatRatio(value: number | null | undefined, digits = 1): string {
  return missing(value) ? DASH : formatPercent(value * 100, digits);
}

/** A ratio shown as a signed percent: 0.123 → +12.3% */
export function formatSignedRatio(value: number | null | undefined, digits = 1): string {
  return missing(value) ? DASH : formatSignedPercent(value * 100, digits);
}

/** A weight as a whole percent: 0.35 → 35% */
export function formatWeight(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Text colour for a gain or a loss */
export function signClass(value: number | null | undefined): string {
  if (missing(value)) {
    return '';
  }
  return value >= 0 ? 'text-green-600' : 'text-red-500';
}

const toDate = (d: Date | string | number) => (d instanceof Date ? d : new Date(d));

/** 11 Dec 2026, 14:30 */
export function formatDateTime(d: Date | string | number): string {
  return toDate(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** 11 Dec 2026 */
export function formatDate(d: Date | string | number | null | undefined): string {
  if (d == null || d === '') {
    return DASH;
  }
  const date = toDate(d);
  return Number.isNaN(date.getTime()) ? String(d) : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** 14:30 */
export function formatTime(d: Date | string | number): string {
  return toDate(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/** Today as YYYY-MM-DD in local time (form defaults) */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
