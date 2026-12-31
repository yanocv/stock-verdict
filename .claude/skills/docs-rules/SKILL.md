---
name: docs-rules
description: Checklist to run before saying a KabuCheck change is done. Use whenever a change touches calculations, thresholds, weights, verdict logic, exit levels, alerts, risk measures, data sources, database tables or UI strings, and before reporting work as finished.
---

# Done checklist (owner's rules)

Go through every item. A change that affects a result isn't done until the docs describe it.

## 1. Document the rule, as built, in the same change
- **As-built rules** (calculations, thresholds, weights, verdict gates, exit levels, alert triggers, risk measures, data sources, fallbacks) → `docs/CALCULATIONS.md`, in the section that covers that step. Give the numbers and where they live (`src/lib/scoring/params.ts` keys).
- **Plans, open items, owner decisions** → `docs/ENGINE_SPEC.md`. Mark plan rows in §10.3 Done with the date when finished; record owner approvals with the date.
- **Tables / database behaviour** → `docs/DATABASE.md`.
- New params go in `DEFAULT_ENGINE_PARAMS` (`params.ts`), not as literals in the engine.

## 2. UI strings
- Every new string in all three: `src/messages/en/common.json`, `ja/common.json`, `pt/common.json`.
- FIEA wording: phrase as price levels, risk levels and the user's own rules ("your 10% trailing stop was hit"). Never "sell now" / "buy now", and avoid 推奨 (recommend) in Japanese.

## 3. Checks (from `C:/Users/...`, uppercase drive)
- `npm run lint` → 0 errors (2 known set-state-in-effect warnings are fine)
- `npm run typecheck` → clean
- `npm run test:run` → all pass. Update the test count in `CLAUDE.md` (Commands section) if it changed.
- Tests sit next to the code (`*.test.ts`). Live-Yahoo tests need `// @vitest-environment node`. Delete any probe files (e.g. `src/__probe.test.ts`).

## 4. Live verdicts
- If the change can alter verdicts or fair values: run `/snapshot` before and after (the owner triggers it, or ask), and list every verdict change by name so the owner can check real tickers.
- If it can alter a verdict through code rather than a number in `params.ts` (a formula, a gate, a data rule): set `rulesVersion` in `DEFAULT_ENGINE_PARAMS` to today's date (a second change on the same day adds a letter), so it counts as a new engine version in the track record (CALCULATIONS §8).
- Say plainly when a change does *not* alter verdicts.

## 5. Git
- Never commit, never push. Leave changes in the working tree; offer a suggested commit message.
