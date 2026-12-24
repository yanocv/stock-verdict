# Tech Stack

| Item | Value |
| --- | --- |
| Document | 02 Tech Stack |
| Version | 1.1 |
| Updated | 2026-12-25 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md) |

KabuCheck is one Next.js application written in TypeScript. Pages and the API live in the same app, all financial calculations run on the server, and the docs are written as code next to it. This document lists each technology, why it was chosen and its status.

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> W[Next.js app<br/>pages + API routes]
    subgraph S[Server]
        W --> E[Verdict engine<br/>scores, gates, fair value]
        E --> DB[(SQLite<br/>verdict log, portfolio,<br/>cached filings)]
    end
    subgraph X[External services]
        direction TB
        Y[(Yahoo Finance)]
        ED[(EDINET<br/>Japan filings)]
        SEC[(SEC EDGAR<br/>US filings)]
        MOF[(Ministry of Finance<br/>JGB yield)]
        AI[Claude API<br/>summary, research]
    end
    E --> X
```

The browser only displays results. Data fetching, scoring and API keys stay on the server ([requirements, section 5](./01-requirements.md#_5-non-functional-requirements)).

## Application

| Area | Technology | Version | Why it was chosen | Status |
| --- | --- | --- | --- | --- |
| Runtime | Node.js | 24 | Current long-term support; its built-in SQLite removes a database dependency | Adopted |
| Framework | Next.js (App Router) | 16.2 | Pages and API in one app; server-side code keeps keys and calculations off the browser; deploys natively to Vercel | Adopted |
| UI | React | 19.2 | Component model, the largest ecosystem | Adopted |
| Language | TypeScript (strict) | 5.9 | Catches type errors in financial calculations before they reach users | Adopted |
| Styling | Tailwind CSS | 4.1 | Consistent spacing and colours from one set of design tokens | Adopted |
| Components | shadcn/ui pattern (Radix UI primitives) | — | Accessible dialogs, tabs and selects that we own and can restyle | Adopted |
| Icons | lucide-react | 0.511 | One consistent icon set | Adopted |
| Charts | Recharts | 3.8 | React-native charts for the price history | Adopted |
| Server data in the browser | TanStack Query | 5.90 | Caching and loading states for analysis results (5 minutes for stocks and market data) | Adopted |
| Client state | Zustand | 5.0 | Small, simple store for language and watchlist | Adopted |
| Languages | next-intl | 4.5 | English, Japanese and Portuguese from one set of keys (343 strings each) | Adopted |
| Validation | Zod | 4.1 | Checks every request body before it reaches the logic | Adopted |
| Dates | date-fns | 4.1 | Date formatting per language | Adopted |
| Fonts | Inter, Noto Sans JP, Geist Mono | — | Clear Latin text, proper Japanese characters, monospaced tickers | Adopted (final choice in 05 Design) |

## Data and AI

| Source | Used for | Access | Why it was chosen |
| --- | --- | --- | --- |
| Yahoo Finance (`yahoo-finance2`) | Prices, history, statements, analyst estimates, news, events, indices, search | No key | Free and covers both markets. Unofficial, so it is checked against official sources |
| EDINET API v2 (Financial Services Agency) | Japanese annual reports: corrections and the five-year record | Free key | The official source for Japanese companies |
| SEC EDGAR | US 10-K figures: corrections and the five-year record | No key | The official source for US companies |
| Ministry of Finance, Japan | 10-year government bond yield for valuations | No key | The official yield, used as Japan's risk-free rate |
| Claude API (Anthropic) | Plain-language summary; company research with web search | API key | Writes in all three languages. Optional: the verdict works without it. Research has daily and monthly budget limits |
| SQLite (Node's built-in `node:sqlite`) | Verdict log, research cache, portfolio, rules, alerts, track record, saved filings | Local file | No server to run at this stage; one file, fully tested. Replaced by a hosted database in phase 2 |

## Quality and delivery

| Area | Tool | Details |
| --- | --- | --- |
| Tests | Vitest 4.1 + Testing Library | 822 tests next to the code, including figures hand-checked against companies' own earnings reports |
| End-to-end tests | Playwright 1.66 (Chromium) | The main flows in a real browser against a production build (`npm run test:e2e`, tests in `e2e/`): Home, stock check, screener, How it works, simulator, 404, languages, dark mode, no sideways scroll at 390 / 1440 px. Every API call is answered from the saved demo data, so no live Yahoo or AI; a console error or hydration warning fails the test |
| Lint and format | ESLint 9, Prettier 3.5 | 0 errors, 0 warnings. Rules enforce braces, type-only imports, strict equality and no `any` |
| Continuous integration | GitHub Actions | On every push and pull request: install, lint, type check, tests, coverage, then the end-to-end tests (report and traces kept when one fails) |
| App hosting | Vercel | [Live demo](./demo.md), deployed automatically from the `dev` branch |
| Docs site | VitePress 1.6 + Mermaid, GitHub Pages | This site, in three languages, published automatically on every push |
| Diagrams | draw.io (`.drawio.svg`), Mermaid | Editable source and picture in one file |
| AI-assisted development | Claude Code | Writes code, tests and docs under rules in `CLAUDE.md`; cannot commit or push ([How we work](./project/how-we-work.md)) |

## Environments

| Environment | Where | What works |
| --- | --- | --- |
| Local | The developer's PC | Everything, including the database: portfolio, track record, verdict log and AI with a key |
| Live demo | Vercel | Stock check, market overview, screener, simulator. No database and no AI: the host keeps no files, and a public link should not spend AI budget |
| Docs | GitHub Pages | This site |

Settings are given by environment variables (see `.env.example`): the AI key and models, the research budget, the database path, and the EDINET and SEC options. Keys are never committed.

## Not decided yet

| Need | When | Candidates |
| --- | --- | --- |
| Sign-in | Phase 2 | A proven service with email and Google login (for example Auth.js, Clerk or Supabase Auth), not a custom build |
| Hosted database | Phase 2 | PostgreSQL on a managed service |
| Email sending | Phase 3 | A transactional email service for alerts |
