/**
 * Numbers inside the formula boxes: one fixed locale (en-US) so the server
 * and the browser write them the same way
 */
export function fixed(value: number, decimals: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** A decimal share as a percent without float noise: 0.20 → "20", 0.225 → "22.5"; a share that isn't exact to one decimal is rounded to a whole percent (2/3 → "67") */
export function pct(share: number): string {
  const tenths = Math.round(share * 1000);
  const exact = Math.abs(share * 1000 - tenths) < 1e-6;
  return exact ? String(tenths / 10) : String(Math.round(share * 100));
}

/** Bar length for a weight, as a share of the largest weight (the largest fills the bar) */
export function weightBar(weight: number, largest: number): string {
  return largest > 0 ? `${Math.round((weight / largest) * 100)}%` : '0%';
}

/** Relative gap between Yahoo's figure and the official one, as the check of CALCULATIONS §2.3 measures it */
export function officialGap(yahoo: number | null, official: number): number | null {
  return yahoo === null || official === 0 ? null : Math.abs(yahoo - official) / Math.abs(official);
}
