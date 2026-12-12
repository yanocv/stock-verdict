# Source data for 02 Tech Stack, 04 Screen Transitions and 05 Design

Collected from the code on 2026-12-11 (branch `dev`). Working notes for writing the documents; not published (excluded in `docs/.vitepress/config.mts`). Delete when the three documents are done.

---

## A. For 02 Tech Stack

### A1. Application

| Layer | Technology | Version | What it does here |
| --- | --- | --- | --- |
| Runtime | Node.js | ≥ 24.14.1 (`engines`); CI uses 24 | Server and scripts; built-in `node:sqlite` needs Node 22.5+ |
| Framework | Next.js (App Router, Turbopack dev) | 16.2 | Pages (`src/app`) and API routes (`src/app/api`) in one app |
| UI library | React | 19.2 | Components |
| Language | TypeScript | 5.9 | Whole codebase, strict typecheck in CI |
| Styling | Tailwind CSS (via `@tailwindcss/postcss`) | 4.1 | Utility classes; theme in `src/app/globals.css` |
| UI components | shadcn/ui pattern: Radix UI primitives + `class-variance-authority` + `clsx` + `tailwind-merge` | Radix dialog, label, select, slot, tabs | `src/components/ui/` (badge, button, card, input, tabs) |
| Icons | lucide-react | 0.511 | All icons |
| Charts | Recharts | 3.8 | Price chart |
| Server data on the client | TanStack Query | 5.90 | `src/features/*/hooks/` (`useStock`, `useMarket`, `usePortfolio`, `useTrackRecord`, `usePositionSize`, `useSearchSuggestions`); caching 5 min for stocks and market |
| Client state | Zustand | 5.0 | Language (`src/state/langStore.ts`) and watchlist (`src/features/verdict/hooks/useWatchlist.ts`), both saved in the browser's localStorage |
| Translations | next-intl | 4.5 | `src/messages/{en,ja,pt}/common.json`, 343 keys each |
| Validation | zod | 4.1 | Request bodies of the portfolio API (`src/lib/portfolio/requests.ts`) |
| Dates | date-fns | 4.1 | Formatting |
| Database | SQLite through Node's built-in `node:sqlite` | Node 24 | File `data/kabucheck.db` (git-ignored): verdict log, AI research cache, portfolio, rules, alerts, track record, EDINET and SEC figures. Opens only where the file system is writable: on the live (Vercel) site it is off and the features that need it are local only |
| AI | Anthropic SDK `@anthropic-ai/sdk` | 1.12 | Summary: `claude-haiku-5-5` (`ANTHROPIC_MODEL`), called via the REST API in `claudeService.ts`. Company research: `claude-opus-5-5` (`RESEARCH_MODEL`) with web search, daily and monthly budget limits |

### A2. External data sources

| Source | Used for | Access | Notes |
| --- | --- | --- | --- |
| Yahoo Finance (`yahoo-finance2` 4.0, unofficial) | Prices, price history, statements, analyst estimates, news, events, indices, search suggestions | No key | Main source; can change or throttle without notice (Yahoo dropped `totalRevenue` overnight on 2026-12-08) |
| EDINET API v2 (Financial Services Agency) | Japanese annual reports: corrections to Yahoo's figures, five-year record | Free key (`EDINET_API_KEY`) | `https://api.edinet-fsa.go.jp/api/v2`; refreshed with `npm run edinet-check` |
| SEC EDGAR | US 10-K figures: corrections, five-year record | No key; User-Agent header (`SEC_USER_AGENT` optional) | `efts.sec.gov` (company search), `data.sec.gov/api/xbrl/companyfacts`; cached 7 days |
| Ministry of Finance, Japan | 10-year JGB yield for the DCF | No key | `mof.go.jp/jgbs/reference/interest_rate/jgbcm.csv` |
| Anthropic Claude API | AI summary, AI company research | `ANTHROPIC_API_KEY` | Optional: the verdict works without it |

### A3. Quality, build and hosting

| Area | Tool | Details |
| --- | --- | --- |
| Tests | Vitest 4.1 (+ Testing Library, happy-dom / jsdom, coverage v8) | 684 tests (2026-12-11), next to the code (`*.test.ts`). Separate configs for long runs: snapshot, track record and backtest, EDINET check, SEC check |
| Lint | ESLint 9 (flat config, `eslint-config-next`) | 0 errors, 0 warnings. Enforces braces, `import type`, `===`, no `any` |
| Format | Prettier 3.5 | |
| CI | GitHub Actions `ci.yml` | On push and pull request to `dev`, `master`, `main`: install, lint, typecheck, tests, coverage (Ubuntu, Node 24) |
| App hosting | Vercel | Live demo https://kabucheck-three.vercel.app. Local-only API (portfolio, track record) answers 404 in production; debug routes too |
| Docs site | VitePress 1.6 + `vitepress-plugin-mermaid` (Mermaid 11) | Three languages (`docs/`, `docs/ja`, `docs/pt`); built and published to GitHub Pages by `docs.yml` on push to `dev`; https://yanocv.github.io/stock-verdict/ |
| Diagrams | draw.io (`.drawio.svg` in `docs/public/diagrams`), Mermaid | |
| Not chosen yet | Sign-in service, hosted database, email sending | Roadmap item 4 (phase 2) |

### A4. Environment variables (`.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | none | AI summary and research; both skipped without it |
| `ANTHROPIC_MODEL` | `claude-haiku-5-5` | Summary model |
| `RESEARCH_ENABLED`, `RESEARCH_MODEL` | true, `claude-opus-5-5` | AI research |
| `RESEARCH_DAILY_BUDGET_USD`, `RESEARCH_MONTHLY_BUDGET_USD`, `RESEARCH_DAILY_MAX_CALLS` | 1, 10, 20 | Research budget guard |
| `RESEARCH_MAX_AGE_DAYS`, `RESEARCH_WAIT_MS` | 7, 45000 | Cache age, how long the page waits for new research |
| `KABUCHECK_DB_PATH`, `VERDICT_LOG_ENABLED` | `data/kabucheck.db`, true | Database |
| `EDINET_API_KEY`, `EDINET_CORRECTIONS` | none, true | Japanese annual reports |
| `SEC_USER_AGENT`, `SEC_CORRECTIONS` | generic, true | US 10-K figures |

### A5. API routes (for 02 and later 11)

| Route | Live site | Purpose |
| --- | --- | --- |
| `GET /api/stock/[ticker]` | Yes | Full analysis, AI research, AI summary |
| `GET /api/market` | Yes | Index dashboard (cached 5 min at the edge) |
| `GET /api/search?q=` | Yes | Search suggestions |
| `GET /api/screener` | Yes | Nikkei 225 scan, streamed progress |
| `/api/portfolio/*` (positions, sales, cash, rules, alerts, check, size) | 404 | Portfolio, local only |
| `GET /api/track-record` | 404 | Track record, local only |
| `/api/debug/*` | 404 | Raw data for development |

---

## B. For 04 Screen Transitions

The draft `docs/04-screen-transitions.md` (2026-12-10) already holds the screen list, transitions, contents per screen, states, and open issues. Facts behind it:

### B1. Screens that exist today

| URL | File | Live site | Contents (top to bottom) |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Yes | Badges BUY/WAIT/AVOID · title "KabuCheck" · tagline · links (Screener, Portfolio, Track record, Simulator) · search box · language switch EN/JA/PT · market dashboard (before a search) · then the stock result (S-02) on the same page |
| `/?ticker=7203.T` | same | Yes | Opens that stock directly (used by the screener) |
| `/screener` | `src/app/screener/page.tsx` | Yes | Scan button, progress, basket card (BUY list), results table (verdict, score, ticker, company, price, fair value, upside) |
| `/portfolio` | `src/app/(member)/portfolio/page.tsx` | Page loads, data 404 | Alerts list, positions table (record sale), risk card, add position form, rules editor |
| `/track-record` | `src/app/(member)/track-record/page.tsx` | Page loads, data 404 | Summary per engine version, one card per cohort |
| `/simulator` | `src/app/simulator/page.tsx` | Yes | Simulator card |

### B2. Stock result today (`VerdictResultPanel.tsx`)

1. Header card: name, ticker, exchange, sector, price, watchlist button.
2. Verdict badge (shows the English word even in JA and PT: `verdict.recommendation` is printed as is), score, confidence, Lynch category, falling-price plan, missing data, data warnings, annual-report corrections.
3. Fair value, range (bear – bull), Buy Below, exit plan, "your size" (BUY, local), link to the simulator, cyclical note, dividend lines. Or "no fair value" with the reason.
4. Tabs: Overview · Why This Verdict? · Chart · Financials · Market & News · How It Works.
5. Overview tab: AI summary · Known events · Five-year record · What moves this company · Analysis (for / against / warnings) · Score breakdown · Key metrics (P/E, P/S, P/B, PEG, EPS, ROE, operating and net margin, D/E, current ratio, dividend yield, beta; Yahoo's figure where ours differs) · Investor lenses (Buffett, Graham, Lynch) · Analyst consensus · Technical signals · DCF sensitivity.

Calculated but not shown anywhere: Japan 6 gates; Quality / Value / Expectations and the gate list (`verdict.split`, `verdict.caps`, only when the split model is on).

### B3. Navigation today

- Links only on the home page header; other pages have their own back link or none. No shared header or footer.
- No sign-in. Watchlist and language are saved in the browser.
- The legal notice ("information, not financial advice") is on the docs site footer, not in the app.

### B4. Behaviour to show in the flows

- Verdict judged on the last finished close: the same verdict all day.
- AI summary loads after the verdict; AI research may be "pending" while it runs (up to 45 s wait).
- Screener: about 2–3 minutes for 225 stocks, progress streamed.
- Portfolio check runs when the portfolio page opens after a market close (Tokyo 15:30, New York 16:00).

---

## C. For 05 Design

### C1. Design tokens: stopgap, final in 05

Added 2026-12-11 (owner's KabuCheck colours). Defined in `src/app/globals.css` as CSS variables on `:root` and mapped to Tailwind with `@theme inline`, so `bg-primary`, `text-muted-foreground` etc. work. Light mode only.

| Token (Tailwind name) | Value | Use |
| --- | --- | --- |
| `background` / `foreground` | #FFFFFF / #111827 | Page, ink |
| `card`, `popover` (+ `-foreground`) | #FFFFFF / #111827 | Cards, menus |
| `primary` / `primary-foreground` | #1D4ED8 / #FFFFFF | Filled buttons, links, active language |
| `secondary`, `muted` / `secondary-foreground` | #F6F7F9 / #111827 | Quiet backgrounds (verdict row, tab bar) |
| `muted-foreground` | #4B5563 | Helper and secondary text |
| `accent` / `accent-foreground` | #EEF2FF / #1D4ED8 | Hover on outline and ghost buttons |
| `destructive` / `destructive-foreground` | #B91C1C / #FFFFFF | Delete, errors |
| `border`, `input` | #E4E7EC | Card and field borders (also the default border colour of every element) |
| `border-strong` | #D0D5DD | Stronger dividers |
| `ring` | #1D4ED8 | Keyboard focus ring |
| `warning` | #B45309 | Warning text |
| `up` / `down` | #047857 / #B91C1C | Price up / down |
| `info` | #EEF2FF | Info tint |
| `buy` / `buy-foreground` | #D1FAE5 / #065F46 | BUY pill |
| `wait` / `wait-foreground` | #FEF3C7 / #92400E | WAIT pill |
| `avoid` / `avoid-foreground` | #FEE2E2 / #991B1B | AVOID pill |

- **Verdict badges** are tinted pills (`rounded-full`, `badge.tsx` variants `buy`, `wait`, `avoid`), and always show the word in the user's language (買い / 様子見 / 回避, COMPRAR / AGUARDAR / EVITAR) through `features/verdict/components/VerdictBadge.tsx`: stock card, "why this verdict", investor lenses, screener, portfolio.
- **Fonts:** Inter (Latin) and Noto Sans JP (Japanese) via `next/font/google` in `layout.tsx`, used on every page through `font-sans`; Geist Mono for tickers (`font-mono`). Arial is no longer used.
- **Dark mode: off.** The page no longer follows the system's dark setting, and `dark:` classes apply only under a `.dark` class that the app never sets (29 such classes exist). 05 decides whether to bring dark mode back.
- Not yet moved onto the tokens: hard-coded Tailwind colours in components (`text-green-600` 22×, `text-red-500` 15×, `text-red-600` 14×, `text-amber-600` 8×, and inline hex colours in charts and score bars). 05 should map them to `up`, `down`, `warning`.
- Unchanged: radius `rounded-md` (6 px) for buttons and inputs; button heights 36 / 32 / 40 px; content width mostly `max-w-4xl` (896 px); Tailwind breakpoints `sm` 640, `md` 768, `lg` 1024 px; pointer cursor on everything clickable.

### C2. Problems found before the stopgap (2026-12-11)

1. ~~Theme colours not defined~~: fixed by the stopgap above (they were used in over 250 places and produced no colour).
2. ~~WAIT badge contrast~~ (white on yellow, about 1.8 : 1): now dark amber on light amber, well above 4.5 : 1; BUY and AVOID likewise.
3. ~~Verdict word not translated on the stock card~~: translated everywhere now.
4. ~~Fonts~~: Inter + Noto Sans JP everywhere.
5. Dark mode: switched off; open for 05.

### C3. Components that exist (`src/components`)

- `ui/`: Badge (default, secondary, destructive, outline, buy, wait, avoid), Button (default, destructive, outline, secondary, ghost, link × default, sm, lg, icon), Card (header, title, description, content), Input, Tabs.
- `verdict/` (16): QuickVerdictCard, ScoreBreakdown, VerdictExplanationPanel, InvestorLensCard, AnalystConsensusCard, TechnicalSignalsCard, DCFSensitivityCard, DurabilityCard, KnownEventsCard, CompanyDriversCard, AINarrativeCard, FinancialStatementsPanel, MacroCalendarPanel, NewsPanel, PriceChart, HowItWorksPanel, WatchlistButton.
- `screener/`: BasketCard, ScreenerResultsTable. `portfolio/`: AddPositionForm, AlertList, PositionsTable, RiskCard, RulesEditor, SaleForm. `track/`: CohortCard, TrackSummaryCard. `simulator/`: SimulatorCard. `market/`: MarketDashboard. `stock/`: StockSearchBar.

### C4. Text length by language (343 strings each)

- Total characters: EN 13,746 · JA 7,040 · PT 15,541. **Portuguese is the longest** (about 13% longer than English overall, up to 3× on short labels); Japanese is about half the characters but each is wider.
- Longest short labels in PT: "Shares" → "Quantidade de ações", "Equity" → "Patrimônio líquido", "Watchlist" → "Lista de Observação", "BUY" → "COMPRAR". Design buttons and tabs for the PT length.

| Label | EN | JA | PT |
| --- | --- | --- | --- |
| Verdicts | BUY / WAIT / AVOID | 買い / 様子見 / 回避 | COMPRAR / AGUARDAR / EVITAR |
| Tabs | Overview · Why This Verdict? · Chart · Financials · Market & News · How It Works | 概要 · なぜこの判断？ · チャート · 財務諸表 · 市場・ニュース · 仕組み | Visão Geral · Por que este veredicto? · Gráfico · Financeiro · Mercado & Notícias · Como Funciona |
| Key values | Fair Value · Buy Below · Confidence · Score | 適正価格 · 買い目安価格 · 信頼度 · スコア | Valor Justo · Comprar Abaixo de · Confiança · Pontuação |
| Screener link | Find BUY stocks — Nikkei Screener | BUY銘柄を探す — 日経平均スクリーナー | Encontrar ações BUY — Screener do Nikkei |
| Tagline | A clear stock verdict, explained. | 日米の個別株に、理由つきの明確な判定を。 | Um veredito claro sobre ações, explicado. |

### C5. Example data for mock-ups (Nikkei 225 scan, 2026-12-10)

| | CyberAgent 4751.T | Toyota 7203.T | Lasertec 6920.T | MUFG 8306.T |
| --- | --- | --- | --- | --- |
| Verdict | BUY | WAIT | WAIT | WAIT |
| Score / confidence | 6.7 / 55% | 6.2 / 61% | 4.4 / 56% | 3.5 / 57% |
| Quality | 6.0 | 6.3 | 8.8 | 6.0 |
| Price | ¥1,291 | ¥3,373 | ¥37,110 | ¥3,184 |
| Fair value (bear – bull) | ¥2,179 (¥1,706 – ¥2,585) | ¥5,425 (¥4,119 – ¥6,161) | ¥5,779 (¥5,000 – ¥6,804) | ¥2,150 (¥1,820 – ¥2,628) |
| Upside / reward : risk | +69% / 3.4 : 1 | +61% / 3.0 : 1 | −84% / −1.0 : 1 | −32% / −0.8 : 1 |
| Method | DCF on free cash flow | DCF on earnings | DCF on free cash flow | P/B–ROE (bank) |
| Exit levels | ¥2,179 · ¥2,397 · stop ¥1,032 | — | — | — |

Scan totals the same day: BUY 2, WAIT 217, AVOID 6 (225 stocks). With the split model (off): BUY 2, WAIT 214, AVOID 9.

Use cases worth a mock-up: BUY with exit levels; WAIT with a big upside but no BUY (Toyota); a great business far too expensive (Lasertec); a bank valued on P/B–ROE (MUFG); a stock with no fair value (profit not from operations, e.g. SoftBank Group); a falling-price BUY warning; missing data and a data warning.
