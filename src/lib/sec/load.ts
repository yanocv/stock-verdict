import type { SecStore } from '@/lib/db/secStore';
import { cikFor, companyFacts, isUsTicker, type FetchFn } from './client';
import { secAnnualFigures, type SecFiling } from './facts';

/** Figures are read again after this long (a 10-K comes once a year; restatements are rare). */
export const SEC_FIGURES_MAX_AGE_MS = 7 * 86_400_000;
/** A ticker SEC didn't know is looked up again after this long. */
export const SEC_NO_CIK_MAX_AGE_MS = 30 * 86_400_000;

/**
 * The latest 10-K figures for a US ticker (CALCULATIONS §2.4): from the cache
 * when fresh, else from SEC (two requests at most), then saved. A failed
 * request falls back to stale figures, else null. Never throws.
 */
export async function secFilingFor(
  ticker: string,
  store: SecStore,
  opts: { fetchFn?: FetchFn; now?: Date } = {}
): Promise<SecFiling | null> {
  const t = ticker.trim().toUpperCase();
  if (!isUsTicker(t)) {
    return null;
  }
  const now = opts.now ?? new Date();
  const age = (at: string) => now.getTime() - Date.parse(at);
  try {
    let company = await store.company(t);
    if (!company || (company.cik === null && age(company.fetchedAt) > SEC_NO_CIK_MAX_AGE_MS)) {
      const cik = await cikFor(t, opts.fetchFn);
      await store.saveCompany(t, cik, now.toISOString());
      company = { cik, fetchedAt: now.toISOString() };
    }
    if (company.cik === null) {
      return null;
    }
    const cached = await store.figures(company.cik);
    if (cached && age(cached.fetchedAt) <= SEC_FIGURES_MAX_AGE_MS) {
      return cached.filing;
    }
    try {
      const facts = await companyFacts(company.cik, opts.fetchFn);
      const filing = facts ? secAnnualFigures(facts) : null;
      await store.saveFigures(company.cik, filing, now.toISOString());
      return filing;
    } catch (err) {
      console.error(`[sec] facts for ${t} failed:`, (err as Error).message);
      return cached?.filing ?? null;
    }
  } catch (err) {
    console.error(`[sec] lookup for ${t} failed:`, (err as Error).message);
    return null;
  }
}
