import type { SecFiling } from '@/lib/sec/facts';
import { openDatabase, DEFAULT_DB_PATH } from './verdictLog';

/** Cache of SEC company numbers and the figures read from their facts (CALCULATIONS §2.4). */
export interface SecStore {
  /** undefined: never looked up; null: no SEC filer */
  company(ticker: string): { cik: number | null; fetchedAt: string } | undefined;
  saveCompany(ticker: string, cik: number | null, fetchedAt: string): void;
  /** undefined: never read; filing null: the company has no 10-K figures */
  figures(cik: number): { filing: SecFiling | null; fetchedAt: string } | undefined;
  saveFigures(cik: number, filing: SecFiling | null, fetchedAt: string): void;
  close(): void;
}

export function openSecStore(path: string = DEFAULT_DB_PATH): SecStore {
  const db = openDatabase(path);
  const getCompany = db.prepare('SELECT cik, fetched_at FROM sec_companies WHERE ticker = ?');
  const putCompany = db.prepare(
    'INSERT INTO sec_companies (ticker, cik, fetched_at) VALUES (?, ?, ?) ON CONFLICT (ticker) DO UPDATE SET cik = excluded.cik, fetched_at = excluded.fetched_at'
  );
  const getFigures = db.prepare('SELECT figures_json, fetched_at FROM sec_figures WHERE cik = ?');
  const putFigures = db.prepare(
    `INSERT INTO sec_figures (cik, accession, period_end, figures_json, fetched_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (cik) DO UPDATE SET accession = excluded.accession, period_end = excluded.period_end, figures_json = excluded.figures_json, fetched_at = excluded.fetched_at`
  );
  return {
    company(ticker) {
      const r = getCompany.get(ticker) as { cik: number | null; fetched_at: string } | undefined;
      return r ? { cik: r.cik, fetchedAt: r.fetched_at } : undefined;
    },
    saveCompany(ticker, cik, fetchedAt) {
      putCompany.run(ticker, cik, fetchedAt);
    },
    figures(cik) {
      const r = getFigures.get(cik) as { figures_json: string | null; fetched_at: string } | undefined;
      return r ? { filing: r.figures_json ? (JSON.parse(r.figures_json) as SecFiling) : null, fetchedAt: r.fetched_at } : undefined;
    },
    saveFigures(cik, filing, fetchedAt) {
      putFigures.run(cik, filing?.docId ?? null, filing?.periodEnd ?? null, filing ? JSON.stringify(filing) : null, fetchedAt);
    },
    close() {
      db.close();
    },
  };
}
