import 'server-only';
/**
 * EDINET API v2 (Financial Services Agency), per the FSA's "EDINET API仕様書
 * (Version 2)", updated 2026-06-03. Server only: the API refuses browser
 * (cross-domain) calls. The key goes in `.env.local` as EDINET_API_KEY and is
 * never logged. CALCULATIONS §2.3.
 */

export const EDINET_BASE = 'https://api.edinet-fsa.go.jp/api/v2';

/** One entry of the daily document list (書類一覧 API, type=2). Only the fields we use. */
export interface EdinetDocument {
  docID: string;
  edinetCode: string | null;
  /** 5 characters: the 4-character securities code plus a check digit "0" (e.g. "72030") */
  secCode: string | null;
  filerName: string | null;
  /** "010" = Cabinet Office Ordinance on disclosure of corporate affairs (companies) */
  ordinanceCode: string | null;
  /** "030000" = 有価証券報告書 (annual securities report) */
  formCode: string | null;
  /** "120" = 有価証券報告書, "130" = its correction, "160" = 半期報告書 */
  docTypeCode: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  /** "YYYY-MM-DD hh:mm", Japan time */
  submitDateTime: string | null;
  /** "0" normal, "1" a withdrawal notice, "2" withdrawn */
  withdrawalStatus: string | null;
  /** "1" when the XBRL → CSV file can be downloaded */
  csvFlag: string | null;
}

export type FetchFn = (url: string) => Promise<Response>;

/** A daily list or a filing's ZIP (a few MB) that takes longer than this counts as failed */
export const EDINET_TIMEOUT_MS = 60_000;
const timedFetch: FetchFn = (url) => fetch(url, { signal: AbortSignal.timeout(EDINET_TIMEOUT_MS) });

export class EdinetError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export function edinetKey(): string | null {
  const key = process.env.EDINET_API_KEY?.trim();
  return key ? key : null;
}

/** "7203.T" → "72030"; null for tickers outside Tokyo. */
export function secCodeOf(ticker: string): string | null {
  const m = /^([0-9][0-9A-Z]{3})(\.T)?$/i.exec(ticker.trim());
  return m?.[1] ? `${m[1].toUpperCase()}0` : null;
}

/** Errors come back as HTTP 200 with a JSON body: {metadata: {status, message}} or {StatusCode, message}. */
function errorOf(json: unknown): EdinetError | null {
  const j = json as { metadata?: { status?: string; message?: string }; StatusCode?: number; statusCode?: number; message?: string };
  const status = Number(j.metadata?.status ?? j.StatusCode ?? j.statusCode ?? 200);
  return status === 200 ? null : new EdinetError(`EDINET ${status}: ${j.metadata?.message ?? j.message ?? 'error'}`, status);
}

/** All documents filed on one day (YYYY-MM-DD), with metadata. */
export async function listDocuments(date: string, key: string, fetchFn: FetchFn = timedFetch): Promise<EdinetDocument[]> {
  const res = await fetchFn(`${EDINET_BASE}/documents.json?date=${date}&type=2&Subscription-Key=${encodeURIComponent(key)}`);
  if (!res.ok) {
    throw new EdinetError(`EDINET HTTP ${res.status}`, res.status);
  }
  const json = (await res.json()) as { results?: EdinetDocument[] };
  const err = errorOf(json);
  if (err) {
    throw err;
  }
  return json.results ?? [];
}

/**
 * A document's XBRL → CSV ZIP (type=5). Success and failure both come back as
 * HTTP 200; the Content-Type tells them apart (spec 3-3).
 */
export async function fetchCsvZip(docID: string, key: string, fetchFn: FetchFn = timedFetch): Promise<Buffer> {
  const res = await fetchFn(`${EDINET_BASE}/documents/${encodeURIComponent(docID)}?type=5&Subscription-Key=${encodeURIComponent(key)}`);
  if (!res.ok) {
    throw new EdinetError(`EDINET HTTP ${res.status}`, res.status);
  }
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('json')) {
    throw errorOf(await res.json()) ?? new EdinetError('EDINET returned JSON instead of a ZIP', 500);
  }
  return Buffer.from(await res.arrayBuffer());
}

/** An annual securities report of a listed company that is still on file. */
export function isAnnualReport(d: EdinetDocument): boolean {
  return d.docTypeCode === '120' && d.ordinanceCode === '010' && d.secCode != null && d.withdrawalStatus === '0';
}
