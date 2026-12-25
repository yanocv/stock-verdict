import type { EdinetDocument } from '@/lib/edinet/client';
import type { EdinetFigures } from '@/lib/edinet/xbrlCsv';
import { num, type Db } from './client';

/** Document types kept from the daily lists: annual and half-year reports and their corrections. */
const KEPT_TYPES = new Set(['120', '130', '160', '170']);

export interface EdinetFiling {
  docId: string;
  secCode: string;
  filerName: string | null;
  docType: string;
  periodEnd: string | null;
  submittedAt: string | null;
  csv: boolean;
}

/** Local index of EDINET filings by listed companies, and the figures read from them (CALCULATIONS §2.3). */
export interface EdinetStore {
  /** Saves one day's document list (listed companies' reports only); later lists overwrite withdrawals */
  saveDay(fileDate: string, docs: EdinetDocument[], fetchedAt: string): Promise<number>;
  /** When the day's list was fetched, or null */
  dayFetchedAt(fileDate: string): Promise<string | null>;
  /** The latest annual securities report (有価証券報告書) still on file */
  latestAnnual(secCode: string): Promise<EdinetFiling | null>;
  saveFigures(docId: string, figures: EdinetFigures, fetchedAt: string): Promise<void>;
  figures(docId: string): Promise<EdinetFigures | null>;
  /** The latest annual report whose figures were saved (read by `npm run edinet-check`), with them; used by the verdict (CALCULATIONS §2.3.1) */
  latestSavedAnnual(secCode: string): Promise<{ docId: string; periodEnd: string; figures: EdinetFigures } | null>;
}

interface FilingRow {
  doc_id: string;
  sec_code: string;
  filer_name: string | null;
  doc_type: string;
  period_end: string | null;
  submitted_at: string | null;
  csv_flag: unknown;
}

const UPSERT_DOC = `
  INSERT INTO edinet_documents (doc_id, sec_code, edinet_code, filer_name, doc_type, period_start, period_end, submitted_at, withdrawal_status, csv_flag, file_date)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
  ON CONFLICT (doc_id) DO UPDATE SET withdrawal_status = excluded.withdrawal_status, csv_flag = excluded.csv_flag`;

export function createEdinetStore(db: Db): EdinetStore {
  return {
    async saveDay(fileDate, docs, fetchedAt) {
      return db.transaction(async (tx) => {
        let kept = 0;
        for (const d of docs) {
          if (d.ordinanceCode !== '010' || !d.secCode || !d.docTypeCode || !KEPT_TYPES.has(d.docTypeCode)) {
            continue;
          }
          await tx.query(UPSERT_DOC, [
            d.docID, d.secCode, d.edinetCode, d.filerName, d.docTypeCode, d.periodStart, d.periodEnd,
            d.submitDateTime, d.withdrawalStatus ?? '0', d.csvFlag === '1' ? 1 : 0, fileDate,
          ]);
          kept++;
        }
        await tx.query(
          'INSERT INTO edinet_days (file_date, fetched_at, documents) VALUES ($1, $2, $3) ON CONFLICT (file_date) DO UPDATE SET fetched_at = excluded.fetched_at, documents = excluded.documents',
          [fileDate, fetchedAt, kept]
        );
        return kept;
      });
    },
    async dayFetchedAt(fileDate) {
      const rows = await db.query<{ fetched_at: string }>('SELECT fetched_at FROM edinet_days WHERE file_date = $1', [fileDate]);
      return rows[0]?.fetched_at ?? null;
    },
    async latestAnnual(secCode) {
      const rows = await db.query<FilingRow>(
        `SELECT * FROM edinet_documents WHERE sec_code = $1 AND doc_type = '120' AND withdrawal_status = '0'
         ORDER BY period_end DESC NULLS LAST, submitted_at DESC NULLS LAST LIMIT 1`,
        [secCode]
      );
      const r = rows[0];
      return r
        ? { docId: r.doc_id, secCode: r.sec_code, filerName: r.filer_name, docType: r.doc_type, periodEnd: r.period_end, submittedAt: r.submitted_at, csv: num(r.csv_flag) === 1 }
        : null;
    },
    async saveFigures(docId, figures, fetchedAt) {
      await db.query(
        'INSERT INTO edinet_figures (doc_id, figures_json, fetched_at) VALUES ($1, $2, $3) ON CONFLICT (doc_id) DO UPDATE SET figures_json = excluded.figures_json, fetched_at = excluded.fetched_at',
        [docId, JSON.stringify(figures), fetchedAt]
      );
    },
    async figures(docId) {
      const rows = await db.query<{ figures_json: string }>('SELECT figures_json FROM edinet_figures WHERE doc_id = $1', [docId]);
      return rows[0] ? (JSON.parse(rows[0].figures_json) as EdinetFigures) : null;
    },
    async latestSavedAnnual(secCode) {
      const rows = await db.query<{ doc_id: string; period_end: string; figures_json: string }>(
        `SELECT d.doc_id, d.period_end, f.figures_json FROM edinet_documents d JOIN edinet_figures f ON f.doc_id = d.doc_id
         WHERE d.sec_code = $1 AND d.doc_type = '120' AND d.withdrawal_status = '0' AND d.period_end IS NOT NULL
         ORDER BY d.period_end DESC, d.submitted_at DESC NULLS LAST LIMIT 1`,
        [secCode]
      );
      const r = rows[0];
      return r ? { docId: r.doc_id, periodEnd: r.period_end, figures: JSON.parse(r.figures_json) as EdinetFigures } : null;
    },
  };
}
