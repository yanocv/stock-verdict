---
name: snapshot
description: Run the Nikkei 225 verdict snapshot (live Yahoo, ~2–3 min) and summarise what changed against the previous run. Run before and after every rule change.
disable-model-invocation: true
allowed-tools: Bash(npm run snapshot), PowerShell(npm run snapshot), Read
---

# Verdict snapshot

1. Run `npm run snapshot` from the uppercase drive path `C:/Users/hayat/Documents/git/stock-verdict`. From `c:/...` vitest loads twice and every suite fails with "Cannot read properties of undefined (reading 'config')". Give it a timeout of at least 300000 ms.
   - Start Postgres first (`docker ps` shows `stock-verdict-postgres-1`; else ask the owner to start Docker Desktop and run `npm run db:up`) and pass the database in the same command: `$env:DATABASE_URL='postgres://kabucheck:kabucheck@localhost:5433/kabucheck'; npm run snapshot`. Without it the saved annual reports are skipped and the verdicts differ from the stock page's.
   - Optional: `SNAPSHOT_TICKERS=7203.T,6758.T` limits the run; `SNAPSHOT_BASE=<file>` compares with a chosen earlier run (see `src/scripts/verdictSnapshot.run.ts`).
2. Read `data/snapshots/comparison.md` (a run with `SNAPSHOT_TICKERS` writes `comparison-partial.md` instead; it is compared with the latest full scan).
3. Report to the owner, short:
   - **The database line first** (top of comparison.md): "Database: not connected", or a warning that the base was taken with a different database state, means the changes are not a rule effect. Say so before anything else.
   - **Coverage alerts next**: a key Yahoo field missing across the scan means a data outage, not a rule effect.
   - Verdict counts now vs before (BUY / WAIT / AVOID).
   - Every verdict change, by name and ticker, with the driver that moved (fair value, cash conversion, analysts, growth, gates).
   - Fair-value moves of more than ~20%, with the reason if visible from the drivers.
   - The current BUY list.
4. Call out clearly that verdict changes alter live verdicts, so the owner can check those tickers in the app.
5. Don't change any code in this skill. Don't commit or push.

Rules for the snapshot itself are in `docs/CALCULATIONS.md` §10.
