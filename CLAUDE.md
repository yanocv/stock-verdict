# KabuCheck (stock-verdict)

Next.js app that turns one ticker (US like `AAPL`, Tokyo like `7203` / `7203.T`) into a BUY / WAIT / AVOID verdict with score, confidence, fair value, exit levels and an AI summary in EN / JA / PT. Owner is a GARP investor (6–24 month holds) in the US and Japan.

## Read first

- **`docs/README.md` — the 11-document set. The docs-first phase (2026-11-19) ended on 2026-12-12 (owner): code work resumes and is built against documents 01–05; screens follow `docs/04-screen-transitions.md` and `docs/05-design.md` (Figma). Documents 06–11 are still written in order alongside the code.**
- `docs/01-requirements.md`, `docs/03-business-flow.md` — what the product does (the numbered doc set is the source of truth)
- `docs/CALCULATIONS.md` — how the system calculates everything today (as built), step by step
- `docs/DATA_PLAN.md` — proposal (2026-12-03): calculate every ratio ourselves from raw figures, compare with official sources (EDINET, J-Quants Free, SEC EDGAR)
- `docs/DATABASE.md` — ER diagram (Mermaid) for the SQLite database: verdict log first, then watchlist, positions, rules, alerts
- `docs/ENGINE_SPEC.md` — source of truth for the verdict engine plans: current gaps, planned layers and gate order, owner decisions (§8, §9.6, §10.4), investing principles (§10), **the plan (§10.3)**
- `docs/archive/` — retired docs (old summary, features, philosophy, parameters, pitch, knowledge base): background only; where they disagree with the numbered docs, ENGINE_SPEC or the code, those win

## Working rules (owner's preferences)

- Never commit and never push. Leave changes in the working tree; the owner reviews in VS Code and decides when to commit and push.
- `dev` is the working and default branch (2026-12-10). `master` is stale; CI runs on `dev`, `master` and `main`.
- Before saying something is done, run lint, typecheck and tests.
- Changes that alter live verdicts must be called out so the owner can check real tickers.
- **Document every rule, as built, in the same change** (owner, 2026-11-19): calculations, thresholds, weights, verdict logic, alert triggers, risk measures, data sources and database behaviour. As-built rules → `docs/CALCULATIONS.md`; plans and owner decisions → `docs/ENGINE_SPEC.md`; tables → `docs/DATABASE.md`. A change that affects a result isn't done until the docs describe it, so the app's full logic is on paper if it is ever launched.
- Phrase alerts as risk levels and the user's own rules ("your 10% trailing stop was hit"), never "sell now" (Japan FIEA / advisory rules).

## Commands

Node 24 (see `engines`).

```sh
npm ci
npm run dev
npm run lint        # eslint . (flat config; 0 errors, 0 warnings)
npm run typecheck
npm run test:run    # vitest; 727 tests as of 2026-12-13
npm run snapshot    # full analysis over the Nikkei 225 (live Yahoo, ~2–3 min); diff vs the previous run in data/snapshots/comparison.md. Run before and after every rule change; `SNAPSHOT_SPLIT=1` also compares the split model (step 7, off) → split-comparison.md
npm run demo-snapshot  # refresh the saved demo data in data/demo/ (committed): Nikkei scan + full analysis of 7203.T, 6762.T, 4751.T, AAPL; the live site falls back to it when Yahoo fails or takes >10 s, and its screener shows the saved scan (CALCULATIONS §1.2)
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
- AI research: `src/lib/research/` — `researchService.ts` (Claude Opus 5.5 + web search + strict `report_research` tool; drops events whose source wasn't retrieved), `getResearch.ts` (cache, budget guard, wait/pending), `eventAdjustment.ts` (events → fair value by fixed rules), `pricing.ts`; UI `features/verdict/components/KnownEventsCard.tsx`; SDK `@anthropic-ai/sdk` 1.x
- Database: `src/lib/db/` — `instances.ts` (shared handles; null if the DB can't open), `researchStore.ts`, `schema.ts` (`ADDED_COLUMNS` for columns added to existing tables), `portfolioStore.ts`, `verdictLog.ts` (`openVerdictLog`, append-only verdict log on Node's built-in `node:sqlite`; file `data/kabucheck.db`, git-ignored)
- Portfolio (step 5b): `src/lib/portfolio/dailyCheck.ts` (`checkPosition`: stop-loss, take-profit 1–2, trailing stop, verdict change against the user's rules), `runDailyCheck.ts` (all open positions vs the latest logged verdict; `autoCheckIfDue` runs it when the page opens after a market close), `src/lib/markets/marketClose.ts` (Tokyo 15:30 / New York 16:00 closes; `finishedBars`); `risk.ts` (5c: value in yen incl. cash, loss if every stop is hit, stock and sector weights vs the user's limits, `sizeForRisk`), `positionSize.ts` ("your size" on BUY cards via `api/portfolio/size` and `usePositionSize`; split into steps when falling); falling = price under both moving averages (`scoring/trend.ts`); `portfolioView.ts` (what the page shows), `requests.ts` (zod bodies); store `src/lib/db/portfolioStore.ts`; prices `services/quoteService.ts`; page `src/app/(member)/portfolio`, cards and hooks `src/features/portfolio/`; CALCULATIONS §11. API `api/portfolio/*` is local only (404 in production, no sign-in yet). No scheduled run or notifications (5b options B/C not chosen)
- TOPIX track record: `src/lib/track/` — `evaluate.ts` (fixed rules of ENGINE_SPEC §10.5: next-day entry, −15% stop, 0.1% per side, 6/12 months vs 1306.T; `summarize` judges only after 12 finished cohorts and 30 BUYs), `report.ts`, `trackRecord.ts` (`buildTrackRecord`, shared by the page and the script); page `src/app/(member)/track-record` + `api/track-record` (local only), cards and hook `src/features/track-record/`; store `db/trackStore.ts`; prices `services/adjustedPrices.ts`; runners `src/scripts/trackCohort.run.ts`, `trackRecord.run.ts` via `vitest.track.config.mts`; CALCULATIONS §12
- EDINET (official Japanese filings): `src/lib/edinet/` — `client.ts` (API v2: daily lists, type=5 CSV ZIP, `secCodeOf`), `zip.ts`, `xbrlCsv.ts` (`extractFigures`: element IDs per standard), `sync.ts` (`syncIndex` 400 days, `annualFigures`, `checkAgainstYahoo` within 1%), `report.ts`, `apply.ts` (`applyFiling`: saved filing's net income, equity, operating cash flow replace Yahoo's when >1% apart; called by `analyzeStock`, CALCULATIONS §2.3.1; `EDINET_CORRECTIONS=false` turns it off); `durability.ts` (`durabilityOf`: 5-year table 経営指標等; loss in ≥2 of 5 years → at most WAIT; `filingYears` feed the cyclical average; CALCULATIONS §2.3.2; card `features/verdict/components/DurabilityCard.tsx`); store `db/edinetStore.ts` (`latestSavedAnnual`); runner `src/scripts/edinetCheck.run.ts` via `vitest.edinet.config.mts`; CALCULATIONS §2.3
- SEC EDGAR (US 10-K, CALCULATIONS §2.4): `src/lib/sec/` — `client.ts` (`cikFor` via EDGAR company search, `companyFacts`; `SEC_USER_AGENT`), `facts.ts` (`secAnnualFigures`: same shape as EDINET figures incl. 5 years), `load.ts` (`secFilingFor`: 7-day cache in `db/secStore.ts`); used by `analyzeStock` via `officialFilingFor` (corrections, durability, cyclical average); runner `src/scripts/secCheck.run.ts` via `vitest.sec.config.mts`
- Backtest (price-only, step 6): `src/lib/backtest/` — `priceSignals.ts` (`PRICE_SIGNALS`, `buildCohorts`, `runPriceBacktest`; reuses `track/evaluate.ts`), `report.ts`; runner `src/scripts/backtest.run.ts` via `vitest.track.config.mts`; CALCULATIONS §13
- Simulator (5q): `src/lib/portfolio/simulator.ts` (`simulate`: yen result, NISA / 20.315%, US withholding 10%, break-even); page `src/app/simulator` (works in production, no server data), card `features/simulator/components/SimulatorCard.tsx`; CALCULATIONS §11.3
- What moves this company (5s): `src/lib/drivers/companyDrivers.ts` (20 industry profiles, factors with helps/hurts, high-debt check); `drivers` in the stock response; card `features/verdict/components/CompanyDriversCard.tsx`; CALCULATIONS §7.1
- Sector bands: `src/lib/benchmarks/industries.ts` (`resolveSectorKey` maps Yahoo industry/sector names; shared with the Japan gates)
- Data (Yahoo Finance, unofficial): `src/lib/services/yahooFinance.ts`, `financialHistoryService.ts`, `macroService.ts` (macro values at the last New York close, `valueAtClose`; CALCULATIONS §1.1), `newsService.ts`, `claudeService.ts`
- Hand-checked figures: `src/lib/formulas/handChecked.fixtures.ts` (copied by hand from companies' 決算短信; tested in `handChecked.test.ts`, compared with Yahoo in the snapshot); CALCULATIONS §2.2
- Verdict snapshot: `src/lib/snapshot/verdictSnapshot.ts` (rows, comparison, report), runner `src/scripts/verdictSnapshot.run.ts` via `vitest.snapshot.config.mts` (`SNAPSHOT_TICKERS` → `comparison-partial.md`, never a later base; `SNAPSHOT_BASE`); CALCULATIONS §10
- Saved demo data and the live site: `src/lib/demo/` (`savedData.ts`: `readSavedScan`, `readSavedStock`, `withTimeout`, `screenerUsesSavedScan`; `savedDate.ts` client-safe), `src/lib/screener/screenerRow.ts` (`ScreenerResult`, shared by the route and the script), `src/lib/localFeatures.ts` (`LOCAL_FEATURES`: portfolio and track record hidden on the live site); runner `src/scripts/demoSnapshot.run.ts` via `vitest.demo.config.mts`; CALCULATIONS §1.2
- Analysis pipeline: `src/lib/analysis/analyzeStock.ts` (`fetchStockInputs`, `marketInputs`, `analyzeStock`, `logVerdict`, `decisionPriceFor`: verdict judged on the last finished close, CALCULATIONS §1.1) — shared by the stock page and the screener, so both give the same verdict
- API: `src/app/api/stock/[ticker]` (full analysis + live AI research + AI narrative), `screener` (same analysis over the full Nikkei 225 in `NIKKEI_UNIVERSE`; saved research only; update the list after Nikkei's April/October reviews), `debug/*` (404 in production)
- UI (folders, 2026-12-12): `src/app/` holds routes only (thin `page.tsx` that composes, `metadata` title per page, template `%s | KabuCheck`, English only for now): `(public)/` for pages anyone can use (stock check, screener, simulator), `(member)/` for the logged-in area (portfolio, track record; local only until accounts exist, 404 on the live site), root `error.tsx` (full-screen, Retry via `unstable_retry`), `global-error.tsx` (own `<html>`, fonts from `app/fonts.ts`, providers), `not-found.tsx` (at the root because most visitors aren't logged in); `(auth)`, `proxy.ts` and session handling come with accounts; every path from `ROUTES` / `stockHref` / `simulatorHref` in `src/constants/routes.ts`; error and not-found screens use `components/common/ErrorState`, errors are reported through `src/hooks/useReportError.ts` (console only for now); `src/features/<feature>/components` and `/hooks` (stock, verdict, market, screener, portfolio, track-record, simulator), plus the feature's own `utils.ts` (pure helpers, tested) and `constants.ts` (lists, colours, message keys); `src/components/ui` (shadcn, hand-written: alert, badge, button (`loading` prop), card, input, label, select, sheet, skeleton, table, tabs, textarea) and `src/components/common` (SiteHeader with Logo, HeaderSearch, nav from `NAV_ITEMS` in `constants/navigation.ts` and the language switch; SiteFooter; LoadingBar / LinkPendingBar / ProgressBar under the header; Toaster with `useToast` and `state/toastStore.ts` (4 s, Undo 6 s, errors stay); DataBadge (saved / sample / settings); EmptyState; ErrorState; PageShell (full width, 32 / 16 px padding), PageHeader, ErrorScreen, NotFoundScreen, LanguageSwitcher, StatusMessage, FormField, Stat, StatTile, InfoRow, Change, SignedRatio, ChoiceGroup); design tokens from Figma 00 Common in `app/globals.css` (map in `docs/05-design.md` §2; `cn` in `lib/utils.ts` knows the custom text, shadow and spacing scales); `BRAND` and `EXTERNAL_LINKS` in `src/constants/`; shared display helpers in `src/utils/` (`format.ts`: money in the stock's own currency, signed percent with 1 decimal, ratio, `formatScore` (6.7/10), dates YYYY-MM-DD and times HH:mm with JST / ET, `DASH` for missing; `score.ts`: score colours and labels) and shared hooks in `src/hooks/` (`useDebounce`, `useReportError`); Home (Figma 01): `features/stock` (`HomeHeader`, `StockSearchBar`: suggestions, invalid-input error, Check → Checking…, Try tags; what Check opens in `utils.ts` `pickSearch`; `HomeShortcuts`; `StockCheck` puts the verdict in place of the markets), `features/market/components/MarketDashboard` (market condition from `api/market`, CALCULATIONS §3.3, and the index tiles); i18n strings in `src/messages/{en,ja,pt}/common.json` — add every new string in all three

## Conventions

- State placement (owner, 2026-12-06): keep state as low as possible, as high as necessary. UI-only state (tabs, hover, open/closed, form inputs) stays in the component that uses it (`useState`); state several children share is lifted to the nearest common parent, usually the page; server data goes through TanStack Query hooks in `src/features/*/hooks/` (`useStock`, `useMarket`), never copied into `useState` or a store; only genuinely app-wide client state goes into Zustand (`src/state/langStore.ts`, `useWatchlist`). Pages stay thin (about 15–30 lines): they compose a header and a feature view; the view fetches through a hook and passes data down as props; cards render. A feature imports another feature's component only through `@/features/...`; inside a feature use relative imports. Financial logic belongs in `src/lib/` on the server, not in components.
- UI building blocks (owner, 2026-12-12): use shadcn (`components/ui`) for every button, input, label, select, textarea and table, never raw elements; icons from lucide, not emoji or text arrows (▲ ↑ →). No user-facing text in components: every string goes in the message files (all three languages), fixed names (TOPIX, tickers, range labels like 1Y) in a `constants.ts`. A helper used by one feature lives in that feature's `utils.ts`; once a second feature needs it, it moves to `src/utils/`. Repeated JSX becomes a small component or a `.map` over a list in `constants.ts`.
- Lint enforces braces on every `if`, `import type` for types, `===` (except `== null`), no `any`
- Missing data is `null` and must stay neutral in scoring; it lowers confidence and is listed in `verdict.missingData`
- Per-share fair value: use `estimateFairValue(...).value` (not `dcfAnalysis.baseCase` directly); never mix statement currency and price currency (`getCurrencyMismatch`)
- Tests that hit live Yahoo need `// @vitest-environment node` (the default jsdom environment blocks the requests with CORS)
- Tests sit next to the code (`*.test.ts`)
- On Windows, run vitest from the path with an uppercase drive letter (`C:/Users/...`). From `c:/...` every suite fails with "Cannot read properties of undefined (reading 'config')" because vitest gets loaded twice
- Balance sheet: use `completeBalanceSheet(stockData.balanceSheet, history)`; the raw snapshot has 0 for equity, assets and liabilities

## History

What was built and decided before 2026-12-10, in order: `docs/archive/STATE_LOG.md`. Add new history there, not here.

## Next

The plan and its status live in `docs/ENGINE_SPEC.md` §10.3 (approved by the owner). In short: verdict log in SQLite (decision journal) → backtest harness (price-only signals first) → Quality / Value / Expectations split with gates → position and portfolio layers.

Diagrams (owner request, 2026-10-25):
- ER diagram: draw it when the database and backend work starts (verdict log, watchlist, positions, alerts, rules). Screen list, transitions and screen contents: `docs/04-screen-transitions.md` (draft 2026-12-10); Figma designs follow in 05 Design (there is no `docs/design/` folder).
- Business flow diagram: draw it at the end of the project.

Housekeeping still open: next-intl prints a harmless ENVIRONMENT_FALLBACK (no timeZone configured) during `next build` (pre-existing); finish merging `docs/archive/` into the numbered docs, refresh pitch deck, verify KOSPI figures in MASTER_PARAMETERS Module 6; Claude Code setup (2026-12-09): `.claude/settings.json` allows lint/typecheck/tests/snapshot and read-only git, denies `git commit` and `git push`; skills `/snapshot` (run + summarise the scan, owner-triggered) and `docs-rules` (done checklist). Still open: optional hook that lints edited files.
