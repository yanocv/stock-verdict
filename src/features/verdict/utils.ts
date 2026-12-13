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

/** Which side of our fair value the price is on: `near` within ±1% (rounded to 0) */
export type ValueGap = 'above' | 'below' | 'near' | 'none';
export type TrendState = 'up' | 'down' | 'mixed' | 'none';
export type QualityLevel = 'strong' | 'fine' | 'weak';

export interface VerdictSummary {
  gap: ValueGap;
  /** Distance from fair value in whole %, always positive */
  pct: number;
  trend: TrendState;
  quality: QualityLevel;
  /** What holds the stock back: the price (fine business, too dear) or the business (cheap, but weak) */
  problem: 'price' | 'business' | 'none';
}

/** Quality = the average of the financials and health scores (0–10): 7 and over strong, 5 and over fine */
export const SUMMARY_QUALITY = { strong: 7, fine: 5 } as const;

/**
 * The one-line summary under the verdict (CALCULATIONS §7.2): built by fixed
 * rules from values the verdict already has, so it is the same every time.
 * Display only; it never changes the verdict.
 */
export function verdictSummary(input: {
  price: number;
  fairValue: number | null;
  trendVsSma50: 'above' | 'below' | null;
  trendVsSma200: 'above' | 'below' | null;
  financialsScore: number;
  healthScore: number;
}): VerdictSummary {
  const { price, fairValue, trendVsSma50: s50, trendVsSma200: s200 } = input;
  let gap: ValueGap = 'none';
  let pct = 0;
  if (fairValue !== null && fairValue > 0 && price > 0) {
    const diff = Math.round((price / fairValue - 1) * 100);
    pct = Math.abs(diff);
    gap = diff === 0 ? 'near' : diff > 0 ? 'above' : 'below';
  }
  const trend: TrendState = !s50 || !s200 ? 'none' : s50 === 'above' && s200 === 'above' ? 'up' : s50 === 'below' && s200 === 'below' ? 'down' : 'mixed';
  const q = (input.financialsScore + input.healthScore) / 2;
  const quality: QualityLevel = q >= SUMMARY_QUALITY.strong ? 'strong' : q >= SUMMARY_QUALITY.fine ? 'fine' : 'weak';
  const problem = gap === 'above' && quality !== 'weak' ? 'price' : quality === 'weak' && (gap === 'below' || gap === 'near') ? 'business' : 'none';
  return { gap, pct, trend, quality, problem };
}

export interface ValueBar {
  /** Positions on the bar in % (0 left, 100 right) */
  buyBelow: number | null;
  fairValue: number;
  price: number;
  /** Bear–bull range of the fair value, when known */
  range: { from: number; to: number } | null;
}

/**
 * Where buy-below, fair value (with its range) and the price sit on the
 * "price and value" bar: a scale from 10% under the lowest to 10% over the
 * highest of them. Null without a fair value.
 */
export function valueBar(v: { price: number; fairValue: number | null; buyBelow: number | null; bear: number | null; bull: number | null }): ValueBar | null {
  if (v.fairValue === null || v.fairValue <= 0 || v.price <= 0) {
    return null;
  }
  const points = [v.price, v.fairValue, v.buyBelow, v.bear, v.bull].filter((x): x is number => x !== null && x > 0);
  const lo = Math.min(...points) * 0.9;
  const hi = Math.max(...points) * 1.1;
  const at = (x: number) => Math.round(((x - lo) / (hi - lo)) * 1000) / 10;
  return {
    buyBelow: v.buyBelow !== null && v.buyBelow > 0 ? at(v.buyBelow) : null,
    fairValue: at(v.fairValue),
    price: at(v.price),
    range: v.bear !== null && v.bull !== null && v.bear > 0 && v.bull > 0 ? { from: at(v.bear), to: at(v.bull) } : null,
  };
}

/** Yahoo's consensus rating (strong_buy, underperform …) as our message key; null for anything else */
const RATING_KEY: Record<string, string> = {
  strong_buy: 'anStrongBuy',
  strongbuy: 'anStrongBuy',
  buy: 'anBuy',
  hold: 'anHold',
  underperform: 'anUnderperform',
  sell: 'anSell',
  strong_sell: 'anStrongSell',
  strongsell: 'anStrongSell',
};

export function analystRatingKey(raw: string | null): string | null {
  return raw ? RATING_KEY[raw.toLowerCase()] ?? null : null;
}

/**
 * How many analysts the card names: the ratings counted in the distribution,
 * so the title and the bar always agree; Yahoo's own count (it counts price
 * targets, often one fewer or more) only when there are no ratings.
 */
export function analystCount(c: { strongBuy: number; buy: number; hold: number; sell: number; strongSell: number; numberOfAnalysts: number | null }): number | null {
  const total = c.strongBuy + c.buy + c.hold + c.sell + c.strongSell;
  return total > 0 ? total : c.numberOfAnalysts;
}

/** Whether every DCF sensitivity cell is under today's price, over it, or both */
export function dcfGridVsPrice(cells: readonly number[], price: number): 'allBelow' | 'allAbove' | 'mixed' | null {
  if (cells.length === 0 || price <= 0) {
    return null;
  }
  if (cells.every((v) => v < price)) {
    return 'allBelow';
  }
  return cells.every((v) => v > price) ? 'allAbove' : 'mixed';
}
