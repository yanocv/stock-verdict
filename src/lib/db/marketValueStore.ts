import type { DatedValue } from '@/types/macro';
import { num, type Db, type SqlValue } from './client';

/**
 * Market values saved by day, for when their source can't be read
 * (CALCULATIONS §1.1). Today one series: `jgb10y`, the 10-year JGB yield from
 * the Ministry of Finance file.
 */
export interface MarketValueStore {
  /**
   * Saves days of one series. A day already saved with the same value is left
   * as it is (no write, `saved_at` keeps the first save); a changed value
   * replaces it.
   */
  save(series: string, days: readonly DatedValue[]): Promise<void>;
  /** The latest saved day on or before `onOrBefore` (YYYY-MM-DD), or null */
  latest(series: string, onOrBefore: string): Promise<DatedValue | null>;
}

export function createMarketValueStore(db: Db, now: () => Date = () => new Date()): MarketValueStore {
  return {
    async save(series, days) {
      // One row per day (a repeated day in one statement would fail ON CONFLICT)
      const byDate = new Map(days.map((d) => [d.date, d.value]));
      if (byDate.size === 0) {
        return;
      }
      // The file is read on every analysis: write only the days that are new or changed
      const dates = [...byDate.keys()].sort();
      const saved = await db.query<{ value_date: string; value: unknown }>(
        'SELECT value_date, value FROM market_values WHERE series = $1 AND value_date >= $2 AND value_date <= $3',
        [series, dates[0]!, dates.at(-1)!]
      );
      const known = new Map(saved.map((r) => [r.value_date, num(r.value)]));
      const changed = [...byDate].filter(([date, value]) => known.get(date) !== value);
      if (changed.length === 0) {
        return;
      }
      const at = now().toISOString();
      const params: SqlValue[] = [];
      const rows = changed.map(([date, value], i) => {
        params.push(series, date, value, at);
        return `($${i * 4 + 1}, $${i * 4 + 2}, $${i * 4 + 3}, $${i * 4 + 4})`;
      });
      await db.query(
        `INSERT INTO market_values (series, value_date, value, saved_at) VALUES ${rows.join(', ')}
         ON CONFLICT (series, value_date) DO UPDATE SET value = excluded.value, saved_at = excluded.saved_at`,
        params
      );
    },
    async latest(series, onOrBefore) {
      const rows = await db.query<{ value_date: string; value: unknown }>(
        'SELECT value_date, value FROM market_values WHERE series = $1 AND value_date <= $2 ORDER BY value_date DESC LIMIT 1',
        [series, onOrBefore]
      );
      const r = rows[0];
      return r ? { date: r.value_date, value: num(r.value) } : null;
    },
  };
}
