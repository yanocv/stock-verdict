/**
 * Display formatting shared by every screen. Pure and client-safe.
 * Missing values (null, undefined, NaN) show as a dash, never as 0.
 * Numbers use the browser's locale; the app language only changes the words.
 * Money is the exception: always one fixed locale (MONEY_LOCALE), so the yen
 * sign is "¥" everywhere and the server and the browser write the same text.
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

/**
 * Money is written in one locale, not the browser's: a Japanese browser would
 * write the full-width "￥", other pages the "¥", and the server and the
 * browser would disagree (hydration mismatch).
 */
const MONEY_LOCALE = 'en-US';

/** Money in the stock's own currency: ¥1,234 or $12.34 */
export function formatMoney(value: number | null | undefined, currency: string, opts: MoneyOptions = {}): string {
  if (missing(value)) {
    return DASH;
  }
  const code = currency || 'USD';
  const max = opts.max ?? (code === 'JPY' ? 0 : 2);
  const min = Math.min(opts.min ?? max, max);
  return new Intl.NumberFormat(MONEY_LOCALE, {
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

/** A change already in percent: +0.8% / −0.8% (real minus sign), 0.0% when flat */
export function formatSignedPercent(value: number | null | undefined, digits = 1): string {
  if (missing(value)) {
    return DASH;
  }
  const abs = Math.abs(value).toFixed(digits);
  if (Number(abs) === 0) {
    return `${abs}%`;
  }
  return `${value > 0 ? '+' : '−'}${abs}%`;
}

/** A score out of 10 with one decimal: 6.7/10 */
export function formatScore(value: number | null | undefined): string {
  return missing(value) ? DASH : `${value.toFixed(1)}/10`;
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
  if (value === 0) {
    return 'text-muted-foreground';
  }
  return value > 0 ? 'text-up' : 'text-down';
}

const toDate = (d: Date | string | number) => (d instanceof Date ? d : new Date(d));

/** Market time zones for "HH:mm JST" / "HH:mm ET" (05 Design, numbers and dates) */
export const MARKET_ZONE = {
  JST: 'Asia/Tokyo',
  ET: 'America/New_York',
} as const;
export type MarketZone = keyof typeof MARKET_ZONE;

/** Year, month, day, hour, minute of a date, in a time zone or the browser's */
function parts(date: Date, zone?: MarketZone): Record<'year' | 'month' | 'day' | 'hour' | 'minute', string> {
  const out = { year: '', month: '', day: '', hour: '', minute: '' };
  const fmt = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    ...(zone ? { timeZone: MARKET_ZONE[zone] } : {}),
  });
  for (const p of fmt.formatToParts(date)) {
    if (p.type in out) {
      out[p.type as keyof typeof out] = p.value;
    }
  }
  return out;
}

const valid = (d: Date) => !Number.isNaN(d.getTime());

/** 2026-12-11 (local date, or the market's date when a zone is given) */
export function formatDate(d: Date | string | number | null | undefined, zone?: MarketZone): string {
  if (d == null || d === '') {
    return DASH;
  }
  const date = toDate(d);
  if (!valid(date)) {
    return String(d);
  }
  const p = parts(date, zone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** 14:30, or 14:30 JST with a market zone */
export function formatTime(d: Date | string | number, zone?: MarketZone): string {
  const date = toDate(d);
  if (!valid(date)) {
    return String(d);
  }
  const p = parts(date, zone);
  return `${p.hour}:${p.minute}${zone ? ` ${zone}` : ''}`;
}

/** 2026-12-11 14:30, or 2026-12-11 14:30 JST with a market zone */
export function formatDateTime(d: Date | string | number, zone?: MarketZone): string {
  const date = toDate(d);
  return valid(date) ? `${formatDate(date, zone)} ${formatTime(date, zone)}` : String(d);
}

/** Today as YYYY-MM-DD in local time (form defaults) */
export function todayIso(): string {
  return formatDate(new Date());
}
