import type { SimResult } from '@/lib/portfolio/simulator';

/**
 * Display helpers for the simulator (CALCULATIONS §11.3). The arithmetic is
 * `simulate` in src/lib; these only split its result for the page.
 */

/** A number typed in a field; empty is NaN (not 0) */
export function num(s: string): number {
  return s.trim() === '' ? NaN : Number(s);
}

/** The result shows once the shares and both prices are typed in */
export function isComplete(shares: string, buyPrice: string, sellPrice: string): boolean {
  return [shares, buyPrice, sellPrice].every((s) => s.trim() !== '');
}

/** Sell price for a "Sell at" chip: buy × (1 + change), to the cent */
export function presetPrice(buy: number, change: number): number {
  return Math.round(buy * (1 + change) * 100) / 100;
}

/** The chip that matches the typed sell price, if any */
export function matchingPreset(buy: number, sell: number, presets: readonly number[]): number | null {
  if (!(buy > 0) || !Number.isFinite(sell)) {
    return null;
  }
  return presets.find((c) => Math.abs(presetPrice(buy, c) - sell) < 0.005) ?? null;
}

export interface Breakdown {
  /** Proceeds − cost, before fees (the result's gain is after both fees) */
  priceGain: number;
  dividends: number;
  fees: number;
  usTax: number;
  tax: number;
  net: number;
}

/** The parts of the result: price gain + dividends − fees − US tax − Japanese tax = what you keep */
export function breakdown(r: SimResult): Breakdown {
  return {
    priceGain: r.gainJpy + r.feesJpy,
    dividends: r.dividendsJpy,
    fees: r.feesJpy,
    usTax: r.usWithholdingJpy,
    tax: r.taxJpy,
    net: r.netJpy,
  };
}

export type BarPart = 'priceGain' | 'priceLoss' | 'dividends' | 'fees' | 'usTax' | 'tax';

/** The bar under "You keep": each part's share of all the amounts, largest parts readable; parts of 0 left out */
export function barParts(b: Breakdown): { part: BarPart; share: number }[] {
  const parts: { part: BarPart; amount: number }[] = [
    { part: b.priceGain >= 0 ? 'priceGain' : 'priceLoss', amount: Math.abs(b.priceGain) },
    { part: 'dividends', amount: b.dividends },
    { part: 'fees', amount: b.fees },
    { part: 'usTax', amount: b.usTax },
    { part: 'tax', amount: b.tax },
  ];
  const total = parts.reduce((s, p) => s + p.amount, 0);
  return total > 0 ? parts.filter((p) => p.amount > 0).map((p) => ({ part: p.part, share: p.amount / total })) : [];
}

/** Yen with its sign: +¥44,624 / −¥11,376 (real minus sign), ¥0 */
export function signedYen(n: number, format: (abs: number) => string): string {
  const rounded = Math.round(n);
  if (rounded === 0) {
    return format(0);
  }
  return `${rounded > 0 ? '+' : '−'}${format(Math.abs(rounded))}`;
}
