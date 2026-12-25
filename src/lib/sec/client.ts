import 'server-only';
import type { CompanyFacts } from './facts';

/**
 * SEC EDGAR, free and without a key (CALCULATIONS §2.4). SEC asks automated
 * clients to name themselves in the User-Agent and allows 10 requests a
 * second. `SEC_USER_AGENT` in `.env.local` sets the name (SEC suggests
 * "Company Name contact@example.com"); the default names the app only.
 */
export const SEC_DEFAULT_USER_AGENT = 'KabuCheck research tool (personal use)';

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export class SecError extends Error {}

function userAgent(): string {
  return process.env.SEC_USER_AGENT?.trim() || SEC_DEFAULT_USER_AGENT;
}

async function getJson(url: string, fetchFn: FetchFn): Promise<unknown> {
  const res = await fetchFn(url, { headers: { 'User-Agent': userAgent(), Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new SecError(`SEC ${res.status} for ${url.replace(/\?.*$/, '')}`);
  }
  return res.json();
}

/**
 * US tickers only: a letter first, up to 7 letters or digits, optionally a share
 * class after a dash (BRK-B, BAC-PL) or a dot (BRK.B, A or B only). An exchange
 * suffix (7203.T, VOD.L, SAP.DE, RY.TO) is not a US ticker, so it never reaches SEC.
 */
export function isUsTicker(ticker: string): boolean {
  const t = ticker.trim().toUpperCase();
  return /^[A-Z][A-Z0-9]{0,6}(?:-[A-Z]{1,2})?$/.test(t) || /^[A-Z]{1,5}\.[AB]$/.test(t);
}

/**
 * The company number (CIK) for a ticker, from EDGAR's company search (the
 * ticker list on www.sec.gov refuses clients without a contact address).
 * Exact ticker match only; null when SEC has no such filer.
 */
export async function cikFor(ticker: string, fetchFn: FetchFn = fetch): Promise<number | null> {
  const t = ticker.trim().toUpperCase().replace('.', '-');
  const json = (await getJson(`https://efts.sec.gov/LATEST/search-index?keysTyped=${encodeURIComponent(t)}`, fetchFn)) as {
    hits?: { hits?: { _id: string; _source?: { tickers?: string } }[] };
  } | null;
  for (const hit of json?.hits?.hits ?? []) {
    const tickers = (hit._source?.tickers ?? '').split(',').map((x) => x.trim().toUpperCase());
    if (tickers.includes(t) || tickers.includes(ticker.trim().toUpperCase())) {
      const cik = Number(hit._id);
      return Number.isInteger(cik) && cik > 0 ? cik : null;
    }
  }
  return null;
}

/** All XBRL facts a company has filed (one request, 1–5 MB). Null when SEC has none. */
export async function companyFacts(cik: number, fetchFn: FetchFn = fetch): Promise<CompanyFacts | null> {
  const id = String(cik).padStart(10, '0');
  return (await getJson(`https://data.sec.gov/api/xbrl/companyfacts/CIK${id}.json`, fetchFn)) as CompanyFacts | null;
}
