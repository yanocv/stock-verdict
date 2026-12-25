# Tech Stack

| Item | Value |
| --- | --- |
| Document | 02 Tech Stack |
| Version | 1.4 |
| Updated | 2026-12-26 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md) |

KabuCheck is one Next.js application written in TypeScript. Pages and the API live in the same app, all financial calculations run on the server, and the docs are written as code next to it. This document lists each technology, why it was chosen and its status.

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> W[Next.js app<br/>pages + API routes]
    subgraph S[Server]
        W --> E[Verdict engine<br/>scores, gates, fair value]
        W --> AU[Better Auth<br/>accounts, sessions]
        AU --> DB
        E --> DB[(PostgreSQL<br/>Docker locally, Neon live<br/>verdict log, portfolio,<br/>cached filings)]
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
| Runtime | Node.js | 26 | Current long-term support; Vercel runs it for builds and functions, chosen by `engines` in `package.json` | Adopted |
| Framework | Next.js (App Router) | 16.5 | Pages and API in one app; server-side code keeps keys and calculations off the browser; deploys natively to Vercel | Adopted |
| UI | React | 19.3 | Component model, the largest ecosystem | Adopted |
| Language | TypeScript (strict) | 6.0 | Catches type errors in financial calculations before they reach users | Adopted |
| Styling | Tailwind CSS | 4.3 | Consistent spacing and colours from one set of design tokens | Adopted |
| Components | shadcn/ui pattern (Radix UI primitives) | — | Accessible dialogs, tabs and selects that we own and can restyle | Adopted |
| Icons | lucide-react | 1.96 | One consistent icon set | Adopted |
| Charts | Recharts | 3.11 | React-native charts for the price history | Adopted |
| Server data in the browser | TanStack Query | 5.108 | Caching and loading states for analysis results (5 minutes for stocks and market data) | Adopted |
| Client state | Zustand | 5.1 | Small, simple store for language and watchlist | Adopted |
| Languages | next-intl | 4.17 | English, Japanese and Portuguese from one set of keys (989 strings each) | Adopted |
| Validation | Zod | 4.6 | Checks every request body before it reaches the logic | Adopted |
| Dates | date-fns | 4.4 | Date formatting per language | Adopted |
| Fonts | Inter, Noto Sans JP, Geist Mono | — | Clear Latin text, proper Japanese characters, monospaced tickers | Adopted (final choice in 05 Design) |

## Data and AI

| Source | Used for | Access | Why it was chosen |
| --- | --- | --- | --- |
| Yahoo Finance (`yahoo-finance2`) | Prices, history, statements, analyst estimates, news, events, indices, search | No key | Free and covers both markets. Unofficial, so it is checked against official sources |
| EDINET API v2 (Financial Services Agency) | Japanese annual reports: corrections and the five-year record | Free key | The official source for Japanese companies |
| SEC EDGAR | US 10-K figures: corrections and the five-year record | No key | The official source for US companies |
| Ministry of Finance, Japan | 10-year government bond yield for valuations | No key | The official yield, used as Japan's risk-free rate |
| Claude API (Anthropic) | Plain-language summary; company research with web search | API key | Writes in all three languages. Optional: the verdict works without it. The summary and the research each have their own budget: the summary at most 300 calls and US$0.50 a day, the research daily and monthly limits |
| PostgreSQL 17 (`pg` 8.23) | Verdict log, research cache, portfolio, rules, alerts, track record, saved filings | `DATABASE_URL` | Since 2026-12-25 (before: a SQLite file, copied across with `npm run db:copy`). Locally in Docker (`npm run db:up`), on the live site Neon (see Accounts and database), in tests PGlite (Postgres inside the test process, 0.6). Setup: [DATABASE.md §5](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md) |

## Accounts and database

Decided by the owner on 2026-12-25 ([#32](https://github.com/yanocv/stock-verdict/issues/32)). Built with accounts in phase 2.

| Area | Technology | Why it was chosen | Status |
| --- | --- | --- | --- |
| Sign-in | Better Auth (open-source library) | Email and password, and Google ([requirements 3-1](./01-requirements.md#_3-1-account)). Users and sessions are stored in our own database, next to each member's data, so deleting an account is one step and no other company holds the accounts. The session rules decided in #10 work without a paid plan: 30 days after the last visit (`expiresIn` 30 days, `updateAge` 1 day), log out on all devices (sessions can be revoked), other sessions ended when the password changes. The screens and emails follow our own designs. No fee per user | Built locally 2026-12-25 (Better Auth 1.7, server side only; off on the live site) |
| Database | PostgreSQL on Neon | Managed Postgres with a free plan (1 GB per project, 100 compute-hours a month, pauses itself when idle) and a Vercel integration that sets the connection settings. Region: the closest to Japan that Neon offers, with the Vercel functions in the same region (checked at setup) | Planned |

Not chosen:
- **Auth.js:** now maintained by the Better Auth team, who recommend Better Auth for new projects.
- **Supabase Auth:** ending sessions after a period without use (#10) needs its paid plan (US$25 a month).
- **Clerk:** accounts would be held in Clerk (US) and the rest of the data in our database, and its ready-made sign-in screens don't match our designs.

Order of work:
1. Move the database from SQLite to Postgres as its own change: the 18 tables in `src/lib/db/schema.ts` and their stores (queries become asynchronous), tests kept in-process. Verdicts don't change. **Done 2026-12-25** (Docker locally; the owner's data copied and checked).
2. Point the live site at it, so portfolio and track record no longer need to be local only.
3. Accounts (#32) on Better Auth, with `user_id` on the member tables ([DATABASE.md](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md)). **Started 2026-12-25:** sign-up, address check, log in, 30-day sessions and password reset, local only (CALCULATIONS §14); `user_id` on the portfolio tables (positions, rules, alerts, daily checks), each member seeing only their own, the same day. On 2026-12-26 the log-in lock (5 wrong passwords → 15 minutes), the invite code, the password again before changing the email or deleting the account, and log out on all devices. The screens, the watchlist in the database and the CAPTCHA follow.

## Quality and delivery

| Area | Tool | Details |
| --- | --- | --- |
| Tests | Vitest 5.1 + Testing Library | 1,060 tests next to the code, including figures hand-checked against companies' own earnings reports, and the API routes. Coverage is measured over all of `src/`, with a floor CI enforces (`vitest.config.mts`) |
| End-to-end tests | Playwright 1.66 (Chromium) | The main flows in a real browser against a production build (`npm run test:e2e`, tests in `e2e/`): Home, stock check, screener, How it works, simulator, 404, languages, dark mode, no sideways scroll at 390 / 1440 px. Every API call is answered from the saved demo data, so no live Yahoo or AI; a console error or hydration warning fails the test |
| Lint and format | ESLint 9.39, Prettier 3.10 | 0 errors, 0 warnings. Rules enforce braces, type-only imports, strict equality and no `any` |
| Continuous integration | GitHub Actions | On every push and pull request: install, a check that no high or critical advisory affects the packages the live site runs (`npm audit`), lint, type check, tests, coverage with its floor, then the end-to-end tests (report and traces kept when one fails). Read-only token; actions pinned to exact commits. Dependabot proposes updates to the packages and actions every Monday |
| App hosting | Vercel | [Live demo](./demo.md), deployed automatically from the `dev` branch |
| Docs site | VitePress 1.6 + Mermaid, GitHub Pages | This site, in three languages, published automatically on every push |
| Diagrams | draw.io (`.drawio.svg`), Mermaid | Editable source and picture in one file |
| AI-assisted development | Claude Code | Writes code, tests and docs under rules in `CLAUDE.md`; cannot commit or push ([How we work](./project/how-we-work.md)) |

## Environments

| Environment | Where | What works |
| --- | --- | --- |
| Local | The developer's PC | Everything, including the database (Postgres in Docker): portfolio, track record, verdict log and AI with a key |
| Live demo | Vercel | Stock check, market overview, screener, simulator. No database and no AI: the host keeps no files, and a public link should not spend AI budget |
| Docs | GitHub Pages | This site |

Settings are given by environment variables (see `.env.example`): the AI key and models, the research budget, the database address (`DATABASE_URL`), and the EDINET and SEC options. Keys are never committed. Phase 2 adds the Better Auth secret and the Google sign-in keys, and the live site's `DATABASE_URL` points at Neon.

## Not decided yet

| Need | When | Candidates |
| --- | --- | --- |
| Email sending | Phase 2 (sign-up confirmation and password reset), phase 3 (alerts) | A transactional email service, for example Resend (free plan: 3,000 emails a month, 100 a day) |
