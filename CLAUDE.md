# KabuCheck (stock-verdict)

Next.js app that turns one ticker (US like `AAPL`, Tokyo like `7203` / `7203.T`) into a BUY / WAIT / AVOID verdict with score, confidence, fair value, exit levels and an AI summary in EN / JA / PT. Owner is a GARP investor (6–24 month holds) in the US and Japan.

## Read first

- **`docs/README.md` — docs-first phase (owner, 2026-11-19): coding is paused until the 11-document set listed there is written and approved. Work through it in order; don't change source code meanwhile.**
- `docs/PROJECT_SUMMARY_FOR_AI_AGENTS.md` — product, philosophy, progress
- `docs/CALCULATIONS.md` — how the system calculates everything today (as built), step by step
- `docs/DATA_PLAN.md` — proposal (2026-12-03): calculate every ratio ourselves from raw figures, compare with official sources (EDINET, J-Quants Free, SEC EDGAR)
- `docs/DATABASE.md` — ER diagram (Mermaid) for the SQLite database: verdict log first, then watchlist, positions, rules, alerts
- `docs/ENGINE_SPEC.md` — source of truth for the verdict engine plans: current gaps, planned layers and gate order, owner decisions (§8, §9.6, §10.4), investing principles (§10), **the plan (§10.3)**
- `docs/docs_INVESTMENT_PHILOSOPHY.md`, `docs/docs_MASTER_PARAMETERS.md` — background only; where they disagree with ENGINE_SPEC or the code, ENGINE_SPEC and the code win

## Working rules (owner's preferences)

- Never commit and never push. Leave changes in the working tree; the owner reviews in VS Code and decides when to commit and push.
- `dev` is the working branch. `master` is stale; CI runs on `dev`, `master` and `main`.
- Before saying something is done, run lint, typecheck and tests.
- Changes that alter live verdicts must be called out so the owner can check real tickers.
- **Document every rule, as built, in the same change** (owner, 2026-11-19): calculations, thresholds, weights, verdict logic, alert triggers, risk measures, data sources and database behaviour. As-built rules → `docs/CALCULATIONS.md`; plans and owner decisions → `docs/ENGINE_SPEC.md`; tables → `docs/DATABASE.md`. A change that affects a result isn't done until the docs describe it, so the app's full logic is on paper if it is ever launched.
- Phrase alerts as risk levels and the user's own rules ("your 10% trailing stop was hit"), never "sell now" (Japan FIEA / advisory rules).

## Commands

Node 24 (see `engines`).

```sh
npm ci
npm run dev
npm run lint        # eslint . (flat config; 0 errors, 2 known set-state-in-effect warnings)
npm run typecheck
npm run test:run    # vitest; 682 tests as of 2026-12-10
npm run snapshot    # full analysis over the Nikkei 225 (live Yahoo, ~2–3 min); diff vs the previous run in data/snapshots/comparison.md. Run before and after every rule change; `SNAPSHOT_SPLIT=1` also compares the split model (step 7, off) → split-comparison.md
npm run cohort      # TOPIX track record: on the first trading day of each month (after the 15:30 close), log the screener's BUYs as that month's cohort (COHORT_PILOT=1: pilot, not counted)
npm run track-record  # judge every cohort vs TOPIX by the fixed rules → data/track/track-record.md
npm run backtest      # price-only signals (falling, momentum) and stop rules on today's Nikkei 225, 6 years, by the TOPIX rules → data/backtest/price-signals.md (~40 s)
npm run sec-check     # SEC EDGAR (US 10-K) vs Yahoo for 30 large US companies → data/sec/check.md; no key (SEC_USER_AGENT optional); SEC_TICKERS=AAPL,MSFT for a few
npm run edinet-check  # EDINET (official annual reports) vs Yahoo → data/edinet/check.md; also saves the figures the verdict uses to correct Yahoo (rerun after the June filing season); needs EDINET_API_KEY; EDINET_TICKERS=7203,8253 for a few
```

Env: copy `.env.example` → `.env.local`. `ANTHROPIC_API_KEY` is optional (AI summary and AI research are skipped without it; research has its own budget settings, see `.env.example`); `ANTHROPIC_MODEL` defaults to `claude-haiku-5-5`. `EDINET_API_KEY` (free, optional) is for `npm run edinet-check`.

## Code map

- Verdict engine: `src/lib/scoring/verdictEngine.ts`; weights and thresholds in `src/lib/scoring/params.ts` (`DEFAULT_ENGINE_PARAMS`; pass `engineParams` to override, e.g. in a backtest; `analyzeStock` takes it too). Split model (step 7, `split.enabled: false`): `expectationsScore`, gates 0/1/1b, `verdict.split` and `verdict.caps`, CALCULATIONS §6.8
- Lenses and filters: `scoring/buffettScore.ts`, `grahamScore.ts`, `lynchScore.ts`, `japanFilter.ts` (6 TOPIX gates), `macroRegime.ts`, `macroScore.ts`
- Formulas: `src/lib/formulas/` — `cyclical.ts` (cyclical industries: lower of trailing EPS and 3–5-year average, no forecasts, zero growth), `ownRatios.ts` (every ratio calculated by us from raw figures: 12-month EPS from quarters, P/E, P/B, ROE, margins, weekly beta vs TOPIX/S&P 500; `dataChecks` compares each with Yahoo's), `fairValue.ts` (`estimateFairValue`: method choice, P/B–ROE for financials, sanity cap; the fair value the verdict uses), `dcfAdvanced.ts` (`runAdvancedDCFForStock`, cash-flow base, risk-free rate per market, growth estimate + fade, ADR currency check), `indexTrend.ts`, `valuation.ts`, `rsi.ts`, `health.ts`, `ratios.ts`
- AI research: `src/lib/research/` — `researchService.ts` (Claude Opus 5.5 + web search + strict `report_research` tool; drops events whose source wasn't retrieved), `getResearch.ts` (cache, budget guard, wait/pending), `eventAdjustment.ts` (events → fair value by fixed rules), `pricing.ts`; UI `components/verdict/KnownEventsCard.tsx`; SDK `@anthropic-ai/sdk` 1.x
- Database: `src/lib/db/` — `instances.ts` (shared handles; null if the DB can't open), `researchStore.ts`, `schema.ts` (`ADDED_COLUMNS` for columns added to existing tables), `portfolioStore.ts`, `verdictLog.ts` (`openVerdictLog`, append-only verdict log on Node's built-in `node:sqlite`; file `data/kabucheck.db`, git-ignored)
- Portfolio (step 5b): `src/lib/portfolio/dailyCheck.ts` (`checkPosition`: stop-loss, take-profit 1–2, trailing stop, verdict change against the user's rules), `runDailyCheck.ts` (all open positions vs the latest logged verdict; `autoCheckIfDue` runs it when the page opens after a market close), `src/lib/markets/marketClose.ts` (Tokyo 15:30 / New York 16:00 closes; `finishedBars`); `risk.ts` (5c: value in yen incl. cash, loss if every stop is hit, stock and sector weights vs the user's limits, `sizeForRisk`), `positionSize.ts` ("your size" on BUY cards via `api/portfolio/size` and `usePositionSize`; split into steps when falling); falling = price under both moving averages (`scoring/trend.ts`); `portfolioView.ts` (what the page shows), `requests.ts` (zod bodies); store `src/lib/db/portfolioStore.ts`; prices `services/quoteService.ts`; page `src/app/portfolio`, cards `components/portfolio/*`, hook `usePortfolio`; CALCULATIONS §11. API `api/portfolio/*` is local only (404 in production, no sign-in yet). No scheduled run or notifications (5b options B/C not chosen)
- TOPIX track record: `src/lib/track/` — `evaluate.ts` (fixed rules of ENGINE_SPEC §10.5: next-day entry, −15% stop, 0.1% per side, 6/12 months vs 1306.T; `summarize` judges only after 12 finished cohorts and 30 BUYs), `report.ts`, `trackRecord.ts` (`buildTrackRecord`, shared by the page and the script); page `src/app/track-record` + `api/track-record` (local only), cards `components/track/*`, hook `useTrackRecord`; store `db/trackStore.ts`; prices `services/adjustedPrices.ts`; runners `src/scripts/trackCohort.run.ts`, `trackRecord.run.ts` via `vitest.track.config.mts`; CALCULATIONS §12
- EDINET (official Japanese filings): `src/lib/edinet/` — `client.ts` (API v2: daily lists, type=5 CSV ZIP, `secCodeOf`), `zip.ts`, `xbrlCsv.ts` (`extractFigures`: element IDs per standard), `sync.ts` (`syncIndex` 400 days, `annualFigures`, `checkAgainstYahoo` within 1%), `report.ts`, `apply.ts` (`applyFiling`: saved filing's net income, equity, operating cash flow replace Yahoo's when >1% apart; called by `analyzeStock`, CALCULATIONS §2.3.1; `EDINET_CORRECTIONS=false` turns it off); `durability.ts` (`durabilityOf`: 5-year table 経営指標等; loss in ≥2 of 5 years → at most WAIT; `filingYears` feed the cyclical average; CALCULATIONS §2.3.2; card `components/verdict/DurabilityCard.tsx`); store `db/edinetStore.ts` (`latestSavedAnnual`); runner `src/scripts/edinetCheck.run.ts` via `vitest.edinet.config.mts`; CALCULATIONS §2.3
- SEC EDGAR (US 10-K, CALCULATIONS §2.4): `src/lib/sec/` — `client.ts` (`cikFor` via EDGAR company search, `companyFacts`; `SEC_USER_AGENT`), `facts.ts` (`secAnnualFigures`: same shape as EDINET figures incl. 5 years), `load.ts` (`secFilingFor`: 7-day cache in `db/secStore.ts`); used by `analyzeStock` via `officialFilingFor` (corrections, durability, cyclical average); runner `src/scripts/secCheck.run.ts` via `vitest.sec.config.mts`
- Backtest (price-only, step 6): `src/lib/backtest/` — `priceSignals.ts` (`PRICE_SIGNALS`, `buildCohorts`, `runPriceBacktest`; reuses `track/evaluate.ts`), `report.ts`; runner `src/scripts/backtest.run.ts` via `vitest.track.config.mts`; CALCULATIONS §13
- Simulator (5q): `src/lib/portfolio/simulator.ts` (`simulate`: yen result, NISA / 20.315%, US withholding 10%, break-even); page `src/app/simulator` (works in production, no server data), card `components/simulator/SimulatorCard.tsx`; CALCULATIONS §11.3
- What moves this company (5s): `src/lib/drivers/companyDrivers.ts` (20 industry profiles, factors with helps/hurts, high-debt check); `drivers` in the stock response; card `components/verdict/CompanyDriversCard.tsx`; CALCULATIONS §7.1
- Sector bands: `src/lib/benchmarks/industries.ts` (`resolveSectorKey` maps Yahoo industry/sector names; shared with the Japan gates)
- Data (Yahoo Finance, unofficial): `src/lib/services/yahooFinance.ts`, `financialHistoryService.ts`, `macroService.ts` (macro values at the last New York close, `valueAtClose`; CALCULATIONS §1.1), `newsService.ts`, `claudeService.ts`
- Hand-checked figures: `src/lib/formulas/handChecked.fixtures.ts` (copied by hand from companies' 決算短信; tested in `handChecked.test.ts`, compared with Yahoo in the snapshot); CALCULATIONS §2.2
- Verdict snapshot: `src/lib/snapshot/verdictSnapshot.ts` (rows, comparison, report), runner `src/scripts/verdictSnapshot.run.ts` via `vitest.snapshot.config.mts` (`SNAPSHOT_TICKERS` → `comparison-partial.md`, never a later base; `SNAPSHOT_BASE`); CALCULATIONS §10
- Analysis pipeline: `src/lib/analysis/analyzeStock.ts` (`fetchStockInputs`, `marketInputs`, `analyzeStock`, `logVerdict`, `decisionPriceFor`: verdict judged on the last finished close, CALCULATIONS §1.1) — shared by the stock page and the screener, so both give the same verdict
- API: `src/app/api/stock/[ticker]` (full analysis + live AI research + AI narrative), `screener` (same analysis over the full Nikkei 225 in `NIKKEI_UNIVERSE`; saved research only; update the list after Nikkei's April/October reviews), `debug/*` (404 in production)
- UI: `src/components/verdict/*`; i18n strings in `src/messages/{en,ja,pt}/common.json` — add every new string in all three

## Conventions

- State placement (owner, 2026-12-06): keep state as low as possible, as high as necessary. UI-only state (tabs, hover, open/closed, form inputs) stays in the component that uses it (`useState`); state several children share is lifted to the nearest common parent, usually the page; server data goes through TanStack Query hooks in `src/hooks/` (`useStock`, `useMarket`), never copied into `useState` or a store; only genuinely app-wide client state goes into Zustand (`src/state/langStore.ts`, `useWatchlist`). Pages fetch and pass data down as props; cards render. Financial logic belongs in `src/lib/` on the server, not in components.
- Lint enforces braces on every `if`, `import type` for types, `===` (except `== null`), no `any`
- Missing data is `null` and must stay neutral in scoring; it lowers confidence and is listed in `verdict.missingData`
- Per-share fair value: use `estimateFairValue(...).value` (not `dcfAnalysis.baseCase` directly); never mix statement currency and price currency (`getCurrencyMismatch`)
- Tests that hit live Yahoo need `// @vitest-environment node` (the default jsdom environment blocks the requests with CORS)
- Tests sit next to the code (`*.test.ts`)
- On Windows, run vitest from the path with an uppercase drive letter (`C:/Users/...`). From `c:/...` every suite fails with "Cannot read properties of undefined (reading 'config')" because vitest gets loaded twice
- Balance sheet: use `completeBalanceSheet(stockData.balanceSheet, history)`; the raw snapshot has 0 for equity, assets and liabilities

## State (2026-10-25)

Done: lint fixed for Next 16; debug routes gated; model ID in env; technicals + DCF now feed the verdict; screener per-share fair value fixed; DCF growth = median of FCF CAGR / revenue CAGR / EPS growth, faded to terminal, capped 15%; missing data neutral + confidence penalty; ADR currency mismatch suppresses fair values; `params.ts`; ENGINE_SPEC v0.3 (§9 model proposal, owner decisions in §9.6: Japan first, NISA, JPY); §9 P1–P3, P8, P9 fixed (trend-based market regime; regime margin-of-safety bonus applied; live US 10Y and MoF JGB 10Y in the DCF; fair value by company type from current earnings (trailing EPS blended with analyst estimate) × cash conversion, earnings basis, P/B–ROE for financials, beta floor, sanity cap; conservative growth (inputs clipped, shrunk halfway to long-run); Yahoo sector/industry names mapped to benchmark sets incl. Industrials and Basic Materials; verdict decided on the displayed score); `docs/CALCULATIONS.md` written; investing principles (Graham + Housel) mapped in ENGINE_SPEC §10. Plan: ENGINE_SPEC §10.3. Owner approved §10 (P11–P14, exit plan with trailing stop on the last part, 2 : 1 reward-to-risk, SQLite for the verdict log); docs updated, source code not yet except P15 (no fair value when profit isn't from operations, e.g. SoftBank). P10 done 2026-11-15 (balance sheet completed from statement history; Graham book value per share and Buffett lens fair value fixed). P11 closed with no change 2026-11-19 (TOPIX implies ~7.5% cost of equity; model already at or above it). P12 done 2026-11-19 (bear/base/bull fair values shown as a range). P13 done 2026-11-19 (BUY needs reward ÷ risk ≥ 2 against the bear value or the 15% stop). ORIX fixed (P/B–ROE uses lower of latest and 4-year average ROE). P14 done 2026-11-19 (extra 5 pt discount when the fair value is uncertain). Next per ENGINE_SPEC §10.3: step 5, verdict log in SQLite (decision journal). Owner approved DATABASE.md and moved portfolio + rules + alerts (5b) and falling-knife + risk (5c) ahead of the backtest. Verdict log built in src/lib/db (2026-11-19), not yet called by the routes. Then the owner paused coding for a docs-first phase (docs/README.md); English, Markdown + Excel for table-heavy docs. Exception 2026-11-23: verdict now decided by gates (ENGINE_SPEC §10.3 step 5d, CALCULATIONS §6.4), FCF from annual statements, Tech Hardware/Semiconductors bands. Later 2026-11-23: banks on capital, AVOID only for weak business, EPS from statements when Yahoo contradicts, insurers on earnings, pharma band, next-year analyst growth, reverse DCF + expectations check, AI company research with budget guard (ENGINE_SPEC §11, CALCULATIONS §9), verdict log connected. Waiting on the owner's API key to run live research.

Not verified against live data: Yahoo's `financialData.financialCurrency` for ADRs (e.g. TSM should be TWD).

## Next

The plan and its status live in `docs/ENGINE_SPEC.md` §10.3 (approved by the owner). In short: verdict log in SQLite (decision journal) → backtest harness (price-only signals first) → Quality / Value / Expectations split with gates → position and portfolio layers.

Diagrams (owner request, 2026-10-25):
- ER diagram: draw it when the database and backend work starts (verdict log, watchlist, positions, alerts, rules). Screen list, transitions and screen contents: `docs/04-screen-transitions.md` (draft 2026-12-10); Figma designs follow in 05 Design (there is no `docs/design/` folder).
- Business flow diagram: draw it at the end of the project.

Housekeeping still open: next-intl prints a harmless ENVIRONMENT_FALLBACK (no timeZone configured) during `next build` (pre-existing); make `dev` the default branch (GitHub settings), merge old docs into one source of truth, refresh pitch deck, verify KOSPI figures in MASTER_PARAMETERS Module 6; Claude Code setup (2026-12-09): `.claude/settings.json` allows lint/typecheck/tests/snapshot and read-only git, denies `git commit` and `git push`; skills `/snapshot` (run + summarise the scan, owner-triggered) and `docs-rules` (done checklist). Still open: optional hook that lints edited files, trim this file.
