import type { SecFiling } from '@/lib/sec/facts';
import { numOrNull, type Db } from './client';

/** Cache of SEC company numbers and the figures read from their facts (CALCULATIONS §2.4). */
export interface SecStore {
  /** undefined: never looked up; null: no SEC filer */
  company(ticker: string): Promise<{ cik: number | null; fetchedAt: string } | undefined>;
  saveCompany(ticker: string, cik: number | null, fetchedAt: string): Promise<void>;
  /** undefined: never read; filing null: the company has no 10-K figures */
  figures(cik: number): Promise<{ filing: SecFiling | null; fetchedAt: string } | undefined>;
  saveFigures(cik: number, filing: SecFiling | null, fetchedAt: string): Promise<void>;
}

export function createSecStore(db: Db): SecStore {
  return {
    async company(ticker) {
      const rows = await db.query<{ cik: unknown; fetched_at: string }>('SELECT cik, fetched_at FROM sec_companies WHERE ticker = $1', [ticker]);
      const r = rows[0];
      return r ? { cik: numOrNull(r.cik), fetchedAt: r.fetched_at } : undefined;
    },
    async saveCompany(ticker, cik, fetchedAt) {
      await db.query(
        'INSERT INTO sec_companies (ticker, cik, fetched_at) VALUES ($1, $2, $3) ON CONFLICT (ticker) DO UPDATE SET cik = excluded.cik, fetched_at = excluded.fetched_at',
        [ticker, cik, fetchedAt]
      );
    },
    async figures(cik) {
      const rows = await db.query<{ figures_json: string | null; fetched_at: string }>('SELECT figures_json, fetched_at FROM sec_figures WHERE cik = $1', [cik]);
      const r = rows[0];
      return r ? { filing: r.figures_json ? (JSON.parse(r.figures_json) as SecFiling) : null, fetchedAt: r.fetched_at } : undefined;
    },
    async saveFigures(cik, filing, fetchedAt) {
      await db.query(
        `INSERT INTO sec_figures (cik, accession, period_end, figures_json, fetched_at) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (cik) DO UPDATE SET accession = excluded.accession, period_end = excluded.period_end, figures_json = excluded.figures_json, fetched_at = excluded.fetched_at`,
        [cik, filing?.docId ?? null, filing?.periodEnd ?? null, filing ? JSON.stringify(filing) : null, fetchedAt]
      );
    },
  };
}
