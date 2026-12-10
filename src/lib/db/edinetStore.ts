import type { EdinetDocument } from '@/lib/edinet/client';
import type { EdinetFigures } from '@/lib/edinet/xbrlCsv';
import { openDatabase, DEFAULT_DB_PATH } from './verdictLog';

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
  saveDay(fileDate: string, docs: EdinetDocument[], fetchedAt: string): number;
  /** When the day's list was fetched, or null */
  dayFetchedAt(fileDate: string): string | null;
  /** The latest annual securities report (有価証券報告書) still on file */
  latestAnnual(secCode: string): EdinetFiling | null;
  saveFigures(docId: string, figures: EdinetFigures, fetchedAt: string): void;
  figures(docId: string): EdinetFigures | null;
  /** The latest annual report whose figures were saved (read by `npm run edinet-check`), with them; used by the verdict (CALCULATIONS §2.3.1) */
  latestSavedAnnual(secCode: string): { docId: string; periodEnd: string; figures: EdinetFigures } | null;
  close(): void;
}

interface FilingRow {
  doc_id: string;
  sec_code: string;
  filer_name: string | null;
  doc_type: string;
  period_end: string | null;
  submitted_at: string | null;
  csv_flag: number;
}

export function openEdinetStore(path: string = DEFAULT_DB_PATH): EdinetStore {
  const db = openDatabase(path);
  const upsertDay = db.prepare(
    'INSERT INTO edinet_days (file_date, fetched_at, documents) VALUES (?, ?, ?) ON CONFLICT (file_date) DO UPDATE SET fetched_at = excluded.fetched_at, documents = excluded.documents'
  );
  const upsertDoc = db.prepare(
    `INSERT INTO edinet_documents (doc_id, sec_code, edinet_code, filer_name, doc_type, period_start, period_end, submitted_at, withdrawal_status, csv_flag, file_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (doc_id) DO UPDATE SET withdrawal_status = excluded.withdrawal_status, csv_flag = excluded.csv_flag`
  );
  const getDay = db.prepare('SELECT fetched_at FROM edinet_days WHERE file_date = ?');
  const latest = db.prepare(
    `SELECT * FROM edinet_documents WHERE sec_code = ? AND doc_type = '120' AND withdrawal_status = '0'
     ORDER BY period_end DESC, submitted_at DESC LIMIT 1`
  );
  const putFigures = db.prepare(
    'INSERT INTO edinet_figures (doc_id, figures_json, fetched_at) VALUES (?, ?, ?) ON CONFLICT (doc_id) DO UPDATE SET figures_json = excluded.figures_json, fetched_at = excluded.fetched_at'
  );
  const getFigures = db.prepare('SELECT figures_json FROM edinet_figures WHERE doc_id = ?');
  const latestSaved = db.prepare(
    `SELECT d.doc_id, d.period_end, f.figures_json FROM edinet_documents d JOIN edinet_figures f ON f.doc_id = d.doc_id
     WHERE d.sec_code = ? AND d.doc_type = '120' AND d.withdrawal_status = '0' AND d.period_end IS NOT NULL
     ORDER BY d.period_end DESC, d.submitted_at DESC LIMIT 1`
  );

  return {
    saveDay(fileDate, docs, fetchedAt) {
      let kept = 0;
      db.exec('BEGIN');
      try {
        for (const d of docs) {
          if (d.ordinanceCode !== '010' || !d.secCode || !d.docTypeCode || !KEPT_TYPES.has(d.docTypeCode)) {
            continue;
          }
          upsertDoc.run(
            d.docID, d.secCode, d.edinetCode, d.filerName, d.docTypeCode, d.periodStart, d.periodEnd,
            d.submitDateTime, d.withdrawalStatus ?? '0', d.csvFlag === '1' ? 1 : 0, fileDate
          );
          kept++;
        }
        upsertDay.run(fileDate, fetchedAt, kept);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
      return kept;
    },
    dayFetchedAt(fileDate) {
      return (getDay.get(fileDate) as { fetched_at: string } | undefined)?.fetched_at ?? null;
    },
    latestAnnual(secCode) {
      const r = latest.get(secCode) as FilingRow | undefined;
      return r
        ? { docId: r.doc_id, secCode: r.sec_code, filerName: r.filer_name, docType: r.doc_type, periodEnd: r.period_end, submittedAt: r.submitted_at, csv: r.csv_flag === 1 }
        : null;
    },
    saveFigures(docId, figures, fetchedAt) {
      putFigures.run(docId, JSON.stringify(figures), fetchedAt);
    },
    figures(docId) {
      const r = getFigures.get(docId) as { figures_json: string } | undefined;
      return r ? (JSON.parse(r.figures_json) as EdinetFigures) : null;
    },
    latestSavedAnnual(secCode) {
      const r = latestSaved.get(secCode) as { doc_id: string; period_end: string; figures_json: string } | undefined;
      return r ? { docId: r.doc_id, periodEnd: r.period_end, figures: JSON.parse(r.figures_json) as EdinetFigures } : null;
    },
    close() {
      db.close();
    },
  };
}
