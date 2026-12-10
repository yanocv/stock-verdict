/**
 * Market closes (Tokyo 15:30 JST, New York 16:00), used by the automatic
 * portfolio check (CALCULATIONS §11, step 5b.3: due after each close) and
 * the decision price (§1.1: last finished close). Weekends are skipped;
 * exchange holidays are not known, so a holiday just causes one extra check
 * on unchanged prices.
 */

export type Market = 'JP' | 'US';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const marketOf = (ticker: string): Market => (ticker.endsWith('.T') ? 'JP' : 'US');

/** Minutes east of UTC for New York at an instant (−300 in winter, −240 in summer). */
function newYorkOffsetMinutes(at: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : -300;
}

/**
 * The most recent close at or before `now`: Tokyo 15:30 JST (UTC+9, no
 * daylight saving), New York 16:00 local time. Monday–Friday only.
 */
export function lastClose(market: Market, now: Date): Date {
  const offsetMin = market === 'JP' ? 540 : newYorkOffsetMinutes(now);
  const local = new Date(now.getTime() + offsetMin * 60_000);
  const [h, min] = market === 'JP' ? [15, 30] : [16, 0];
  let dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  for (let i = 0; i < 10; i++) {
    const weekday = new Date(dayStart).getUTCDay();
    const offset = market === 'JP' ? 540 : newYorkOffsetMinutes(new Date(dayStart + 12 * HOUR));
    const close = dayStart + h * HOUR + min * 60_000 - offset * 60_000;
    if (weekday !== 0 && weekday !== 6 && close <= now.getTime()) {
      return new Date(close);
    }
    dayStart -= DAY;
  }
  throw new Error('no close found');
}

/** True when a market the positions trade on has closed since the last check (or there was none). */
export function checkDue(lastCheckAt: string | null, tickers: readonly string[], now: Date = new Date()): boolean {
  if (tickers.length === 0) {
    return false;
  }
  if (lastCheckAt === null) {
    return true;
  }
  const last = Date.parse(lastCheckAt);
  const markets = new Set(tickers.map(marketOf));
  return [...markets].some((m) => lastClose(m, now).getTime() > last);
}

/**
 * Daily bars whose session has closed (since 2026-12-10): a bar for today
 * while the market is still open is dropped, so the verdict uses the last
 * finished close and gives the same answer at any time of the day
 * (CALCULATIONS §1.1). Bar dates are the market's own trading date (YYYY-MM-DD).
 */
export function finishedBars<T extends { date: string }>(bars: readonly T[], market: Market, now: Date = new Date()): T[] {
  const closed = lastClose(market, now).getTime();
  return bars.filter((b) => Date.parse(`${b.date.slice(0, 10)}T00:00:00Z`) <= closed);
}
