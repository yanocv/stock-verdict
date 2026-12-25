import type { ChartDataPoint } from '@/types';

/**
 * Measured yen sensitivity of a Tokyo stock (ENGINE_SPEC 5s option 3,
 * CALCULATIONS §7.1). Pure. Weekly returns over the last YEN_WEEKS weeks:
 * stock = a + b·TOPIX + c·USDJPY. `c` is the stock's move for a 1% weaker yen
 * (USD/JPY up 1%) **apart from the market's own move**, since a weak yen also
 * lifts TOPIX. Shown as a direction only when |t| ≥ YEN_MIN_T. Display only.
 */
export const YEN_WEEKS = 104;
/** Fewer weekly returns than this → not measured */
export const YEN_MIN_WEEKS = 80;
/** |t| below this → "no clear link" (about 95% confidence) */
export const YEN_MIN_T = 2;

export interface YenSensitivity {
  /** Stock % move for a 1% weaker yen, apart from TOPIX (0.4 = +0.4%) */
  perWeakerYenPct: number;
  /** t-statistic of that coefficient */
  t: number;
  weeks: number;
  /** helps: a weaker yen went with a higher price; hurts: lower; unclear: |t| < YEN_MIN_T */
  link: 'helps' | 'hurts' | 'unclear';
}

const DAY = 86_400_000;
const MONDAY_1970 = Date.UTC(1970, 0, 5);

/** Last close of each calendar week (Monday-based), keyed by week number */
function weeklyCloses(points: readonly ChartDataPoint[] | null | undefined): Map<number, number> {
  const out = new Map<number, { t: number; close: number }>();
  for (const p of points ?? []) {
    const t = new Date(p.date).getTime();
    if (!Number.isFinite(t) || !Number.isFinite(p.close) || p.close <= 0) {continue;}
    const week = Math.floor((t - MONDAY_1970) / (7 * DAY));
    const prev = out.get(week);
    if (!prev || t > prev.t) {out.set(week, { t, close: p.close });}
  }
  return new Map([...out].map(([w, v]) => [w, v.close]));
}

export function yenSensitivity(
  stock: readonly ChartDataPoint[] | null | undefined,
  topix: readonly ChartDataPoint[] | null | undefined,
  usdJpy: readonly ChartDataPoint[] | null | undefined
): YenSensitivity | null {
  const s = weeklyCloses(stock);
  const m = weeklyCloses(topix);
  const f = weeklyCloses(usdJpy);
  const weeks = [...s.keys()].filter((w) => m.has(w) && f.has(w)).sort((a, b) => a - b).slice(-(YEN_WEEKS + 1));
  const ys: number[] = [];
  const ms: number[] = [];
  const fs: number[] = [];
  for (let i = 1; i < weeks.length; i++) {
    // Only consecutive weeks, so a gap never becomes one long "weekly" return
    if (weeks[i]! - weeks[i - 1]! !== 1) {continue;}
    const ret = (x: Map<number, number>) => x.get(weeks[i]!)! / x.get(weeks[i - 1]!)! - 1;
    ys.push(ret(s));
    ms.push(ret(m));
    fs.push(ret(f));
  }
  const n = ys.length;
  if (n < YEN_MIN_WEEKS) {return null;}
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const [my, mm, mf] = [mean(ys), mean(ms), mean(fs)];
  let smm = 0, sff = 0, smf = 0, smy = 0, sfy = 0;
  for (let i = 0; i < n; i++) {
    const dm = ms[i]! - mm;
    const df = fs[i]! - mf;
    const dy = ys[i]! - my;
    smm += dm * dm;
    sff += df * df;
    smf += dm * df;
    smy += dm * dy;
    sfy += df * dy;
  }
  const det = smm * sff - smf * smf;
  if (!(det > 0)) {return null;}
  const b = (sff * smy - smf * sfy) / det;
  const c = (smm * sfy - smf * smy) / det;
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const e = ys[i]! - my - b * (ms[i]! - mm) - c * (fs[i]! - mf);
    sse += e * e;
  }
  const se = Math.sqrt((sse / (n - 3)) * (smm / det));
  const t = se > 0 ? c / se : 0;
  const link = Math.abs(t) < YEN_MIN_T ? 'unclear' : c > 0 ? 'helps' : 'hurts';
  return { perWeakerYenPct: c, t, weeks: n, link };
}
