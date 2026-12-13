/**
 * When the track record's rules (TRACK_RULES in evaluate.ts) were fixed and
 * last changed (ENGINE_SPEC §10.5, CALCULATIONS §12). Shown on the page next
 * to the rules; a later rule change adds its date here.
 */
export const TRACK_RULES_HISTORY = {
  /** Rules fixed before any data */
  fixedOn: '2026-11-30',
  /** Stop changed from 15% on daily closes to 20% on weekly closes, before the first counted cohort */
  stopChangedOn: '2026-12-10',
} as const;
