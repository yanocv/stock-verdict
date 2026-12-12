import type { DataWarning } from '@/types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from now until a date (negative once it has passed); null without a date */
export function daysUntil(iso: string | null, now: number = Date.now()): number | null {
  if (!iso) {
    return null;
  }
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : Math.ceil((time - now) / DAY_MS);
}

/** VIX bands: under 15 calm, under 20 normal, under 30 elevated, else fear */
export type VixBand = 'calm' | 'normal' | 'elevated' | 'fear';

export function vixBand(vix: number): VixBand {
  if (vix < 15) {
    return 'calm';
  }
  if (vix < 20) {
    return 'normal';
  }
  return vix < 30 ? 'elevated' : 'fear';
}

/** A message key and its values (shown with next-intl's t) */
export type Message = { key: string; values?: Record<string, string | number> };

const fixed = (v: number | null | undefined, digits = 2) => (v == null ? '—' : v.toFixed(digits));
const millions = (v: number | null | undefined) =>
  v == null ? '—' : `${(v / 1e6).toLocaleString(undefined, { maximumFractionDigits: 0 })}M`;

/** One line per data warning (CALCULATIONS §6.4a) */
export function dataWarningMessage(w: DataWarning): Message {
  switch (w.code) {
    case 'eps-sources':
      return { key: 'dataWarning_eps', values: { ours: fixed(w.ours), yahoo: fixed(w.yahoo) } };
    case 'book-value-sources':
      return { key: 'dataWarning_bookValue', values: { ours: fixed(w.ours), yahoo: fixed(w.yahoo) } };
    case 'shares-sources':
      return { key: 'dataWarning_shares', values: { ours: millions(w.ours), yahoo: millions(w.yahoo) } };
    case 'one-off-profit':
      return { key: 'dataWarning_oneOff', values: { pct: w.ours != null && w.yahoo ? Math.round((w.ours / w.yahoo) * 100) : '—' } };
    case 'fcf-unknown':
      return { key: 'dataWarning_fcf' };
    case 'too-good':
      return { key: 'dataWarning_tooGood', values: { ratio: w.ours != null && w.yahoo ? (w.ours / w.yahoo).toFixed(1) : '—' } };
  }
}
