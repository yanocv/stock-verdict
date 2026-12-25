/**
 * Missing-field check (ENGINE_SPEC step 5aa), shared by the snapshot report
 * and the live screener. Client-safe: no server imports.
 *
 * Key raw inputs whose coverage across a scan is tracked. On 2026-12-08
 * Yahoo stopped sending `totalRevenue` overnight and revenue went missing for
 * every stock; this makes such a break visible. Debt is watched too: a
 * missing debt figure stays unknown (never "no debt"), so if Yahoo stopped
 * sending it, D/E would go missing everywhere and this would say so.
 */
export const KEY_FIELDS = [
  'revenue', 'netIncome', 'operatingCashFlow', 'capex', 'equity', 'debt', 'shares', 'eps', 'analystEstimate', 'priceHistory',
] as const;
export type KeyField = (typeof KEY_FIELDS)[number];

/** Alert when fewer than `minShare` of the stocks have a field, or the share fell `maxDrop` or more since the last run */
export const COVERAGE_LIMITS = { minShare: 0.5, maxDrop: 0.15 } as const;

/** The live screener warns only once this many stocks have been analysed, so the first few rows can't trip it */
export const LIVE_COVERAGE_MIN_ROWS = 50;

export interface FieldCoverage { field: KeyField; have: number; of: number; share: number }

/**
 * Share of the rows (failed fetches and rows without field records left out)
 * that have each field; null when none record fields. A field no row records
 * (added to KEY_FIELDS after an older snapshot was taken) is left out, so it
 * reads as "not recorded" rather than 0%.
 */
export function coverageOf(rows: readonly { fields?: Partial<Record<KeyField, boolean>>; error?: string | null }[]): FieldCoverage[] | null {
  const counted = rows.filter((r) => !r.error && r.fields);
  if (counted.length === 0) {return null;}
  return KEY_FIELDS.flatMap((field) => {
    if (!counted.some((r) => r.fields !== undefined && field in r.fields)) {return [];}
    const have = counted.filter((r) => r.fields?.[field]).length;
    return [{ field, have, of: counted.length, share: have / counted.length }];
  });
}

/**
 * Live screener (CALCULATIONS §1.2): the fields fewer than half of the
 * analysed stocks have, once at least LIVE_COVERAGE_MIN_ROWS are in. Empty
 * for the saved scan (its rows record no fields) and while too few are in.
 */
export function lowCoverage(
  rows: readonly { fields?: Partial<Record<KeyField, boolean>>; error?: string | null }[],
  minRows = LIVE_COVERAGE_MIN_ROWS
): FieldCoverage[] {
  const cov = coverageOf(rows);
  if (!cov || (cov[0]?.of ?? 0) < minRows) {return [];}
  return cov.filter((c) => c.share < COVERAGE_LIMITS.minShare);
}
