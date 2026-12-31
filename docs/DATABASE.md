# KabuCheck database (ER diagram)

> Status: **approved by the owner 2026-11-19** (§3). Step-5 tables **built** in `src/lib/db/` and used by the routes. Portfolio tables (`positions`, `position_sales`, `user_rules`, `alerts`) **built 2026-12-09**, `daily_checks` 2026-12-10 (step 5b, as in §1a below; no screen yet). Rules as built: CALCULATIONS.md §8 and §11.
> Engine: **Postgres 17** since 2026-12-25 (Docker locally, Neon on the live site once connected; PGlite in tests), §5. Before that a SQLite file; `npm run db:copy` moves it across. ENGINE_SPEC §10.3 step 5; choice in 02 Tech Stack (#32).

## 1. Diagram

**Step 5 builds the four tables at the top** (verdict log). The rest is drawn now so the structure won't need to change later; it is built with the watchlist, alerts and position features.

```mermaid
erDiagram
    stocks ||--o{ verdicts : "is judged in"
    engine_versions ||--o{ verdicts : "produced"
    verdicts ||--|| verdict_inputs : "was based on"

    stocks ||--o{ watchlist_items : "is followed in"
    stocks ||--o{ positions : "is held in"
    positions ||--o{ position_sales : "is sold in"
    stocks ||--o{ alert_rules : "is watched by"
    alert_rules ||--o{ alerts : "fires"
    positions |o--o{ alerts : "concerns"
    verdicts |o--o{ alerts : "triggered by"

    stocks {
        text ticker PK "7203.T, AAPL"
        text name
        text market "JP or US"
        text sector
        text industry
        text currency "price currency"
        text financial_currency "statement currency (ADRs differ)"
        datetime updated_at
    }

    engine_versions {
        integer id PK
        text params_hash UK "hash of params.ts values"
        text params_json "full DEFAULT_ENGINE_PARAMS"
        text app_version "git commit"
        datetime created_at
    }

    verdicts {
        integer id PK
        text ticker FK
        integer engine_version_id FK
        datetime created_at
        date data_as_of "price date"
        text source "full or screener"
        real price
        text recommendation "BUY WAIT AVOID"
        real score_overall
        integer confidence
        real score_valuation
        real score_financials
        real score_health
        real score_technical
        real score_macro
        real score_news
        real fair_value "null when none"
        real fair_value_bear
        real fair_value_bull
        text fair_value_method "dcf-fcf dcf-earnings pb-roe"
        text fair_value_note "capped, currency-mismatch, non-operating-earnings"
        real suggested_buy
        real reward_to_risk
        text regime "risk-on neutral risk-off"
        real regime_mos_bonus "extra discount the regime asked for"
        text missing_data_json
        text reasons_json "for and against"
        real score_quality "split model only, else null"
        real score_expectations "split model only, else null"
        text caps_json "gates that held it down, split model only"
    }

    verdict_inputs {
        integer verdict_id PK,FK
        text financials_json
        text balance_sheet_json
        text dcf_json
        text technicals_json
        text macro_json
    }

    watchlist_items {
        integer id PK
        text ticker FK
        datetime added_at
        text notes
        text tags_json
    }

    positions {
        integer id PK
        text ticker FK
        text account "NISA or taxable"
        real buy_price
        integer shares
        date bought_on
        real peak_price "for the trailing stop"
        text status "open or closed"
        date closed_on
    }

    position_sales {
        integer id PK
        integer position_id FK
        date sold_on
        integer shares
        real price
    }

    user_rules {
        integer id PK "single row for now"
        text mode "value-hunter quality-compounder"
        real stop_loss_pct "0.15"
        real trailing_stop_pct "0.10"
        text take_profit_json "steps"
        real theme_limit_pct "0.30"
        real max_stock_pct
        text language "en ja pt"
        datetime updated_at
    }

    alert_rules {
        integer id PK
        text ticker FK
        text type "buy-level verdict-change results overheated stop"
        integer enabled
    }

    alerts {
        integer id PK
        integer alert_rule_id FK
        integer position_id FK "optional"
        integer verdict_id FK "optional"
        datetime triggered_at
        text message "your own rule, never 'sell now'"
        datetime read_at
    }
```

Since 2026-12-25 (#32) `users` exists and `positions`, `user_rules` and `daily_checks` carry `user_id` (see the account tables below); `watchlist_items` and `alert_rules` get theirs when they are built.

### 1a. Portfolio tables as built (2026-12-09, step 5b)

Built in `src/lib/db/schema.ts` and `portfolioStore.ts`. They differ from the diagram above as follows; the diagram shows the later shape.

| Table | As built | Differs from the diagram |
|---|---|---|
| `positions` | id, ticker, account (`nisa` / `taxable`), buy_price, shares, bought_on, peak_price, **last_verdict**, status, closed_on, **notes** | `last_verdict` added: the verdict at the previous daily check, so a change can be reported. No foreign key to `stocks` yet: a position can be entered before the stock has been analysed |
| `position_sales` | id, position_id, sold_on, shares, price | as drawn |
| `user_rules` | id (always 1 until 2026-12-25; now from a sequence, one row per member), stop_loss_pct, trailing_stop_pct, take_profit_json, updated_at; since 2026-12-10 (5c): risk_per_trade_pct (0.01), max_stock_pct (0.2), max_sector_pct (0.3, the diagram's theme_limit_pct), cash_jpy (0) | mode and language come with the settings screen. Cash is kept here because there is one user; it moves to its own table with accounts |
| `alerts` | id, position_id, verdict_id, **type**, **details_json**, triggered_at, read_at | No `alert_rules` table yet: every position gets the same checks, and `type` names the rule (stop-loss, take-profit-1, take-profit-2, trailing-stop, verdict-change). `alert_rules` arrives with the watchlist alerts (buy level, results). `details_json` (price, level, shares, verdict before and after) replaces the stored `message`; the text is written in the user's language when shown |

| `daily_checks` (2026-12-10) | id, checked_at, trigger (`auto` / `manual`), positions_checked, alerts, no_price_json | Not in the diagram: one row per run of the daily check, so the page knows when the next automatic check is due (CALCULATIONS §11). Since 2026-12-26 a run is claimed first: under a lock per owner (an advisory lock on the owner's id), the row is written with 0, 0 and `[]` when a check is due and filled in when the check ends, or deleted when it fails, so two page loads at once run one check (`claimCheck`, `recordCheck`, `dropCheck`) |

| `track_cohorts` (2026-12-10) | id, month (YYYY-MM, Tokyo), run_at, engine_version_id, pilot, universe_json | Not in the diagram: one row per monthly screener run for the TOPIX track record (CALCULATIONS §12). A unique index allows one non-pilot cohort per month |
| `track_members` (2026-12-10) | id, cohort_id, ticker, verdict_id, signal_price | The BUYs of a cohort, linked to their logged verdicts |

| `edinet_days` (2026-12-10) | file_date (key), fetched_at, documents | Not in the diagram: which EDINET daily lists were fetched (CALCULATIONS §2.3). A day fetched on a later day is final |
| `edinet_documents` (2026-12-10) | doc_id (key), sec_code, edinet_code, filer_name, doc_type (120 annual, 130 its correction, 160 half-year, 170 its correction), period_start, period_end, submitted_at, withdrawal_status, csv_flag, file_date | Listed companies' reports only; index `(sec_code, doc_type, period_end)` |
| `edinet_figures` (2026-12-10) | doc_id (key), figures_json, fetched_at | Figures read from a report's CSV, so each report is downloaded once |
| `sec_companies` (2026-12-10) | ticker (key), cik (null: no SEC filer), fetched_at | Not in the diagram: a US ticker's SEC company number (CIK), looked up once (CALCULATIONS §2.4) |
| `sec_figures` (2026-12-10) | cik (key), accession (latest 10-K), period_end, figures_json (null: no 10-K figures), fetched_at | The figures read from SEC company facts; read again after 7 days |
| `market_values` (2026-12-31) | series and value_date (key together), value, saved_at | Not in the diagram: market values saved by day, for when their source can't be read. Today one series, `jgb10y`: the 10-year JGB yield from the Ministry of Finance file, whose last saved day stands in when the file doesn't load or has no row yet (CALCULATIONS §1.1). A day already saved with the same value is not written again; a changed value replaces it (`saved_at`: when the value was first saved or last changed). Copied by `db:copy` and `db:push` like the other tables |

**Adding columns later:** `CREATE TABLE IF NOT EXISTS` leaves an existing table alone, so columns added after a table was first created are listed in `ADDED_COLUMNS` (`schema.ts`) and added with `ALTER TABLE … ADD COLUMN` when the database opens, with their defaults filling existing rows.

A unique index on `alerts (position_id, type)` for every type except verdict-change makes the stop and take-profit alerts fire once per position. Since 2026-12-26 a second one, `verdict_change_once` on `alerts (position_id, verdict_id)` for verdict-change only, keeps a verdict change to one alert per position and logged verdict: two checks at once could otherwise both write it. On a database made before that, the step in `UPGRADES` first deletes the extra copies (the oldest of each stays), then creates the index; it runs once.

### Research tables (added 2026-11-23)

| Table | Columns | Purpose |
|---|---|---|
| `company_research` | id, ticker, researched_at, model, research_json, cost_usd | Saved AI research per stock (CALCULATIONS §9); the newest is reused for 7 days |
| `api_usage` | id, at, purpose, ticker, model, input_tokens, output_tokens, web_searches, cost_usd, ok | Every paid API call, successful or not, for the budget guard and cost history. `purpose` is `research` (CALCULATIONS §9) or, since 2026-12-26, `narrative` (the AI summary, §7.5); each has its own budget. A research call is written **before** it starts, at the most it could cost (US$0.50, `FAILED_CALL_ESTIMATE_USD`), and corrected when it finishes (`settleUsage`), so calls still running count against the budget and a call that never finishes stays counted. The summary's call is written when it returns (it waits at most 10 s) |

`verdict_inputs` also has `research_json`: the research a verdict used.

### Account tables (added 2026-12-25, #32; Better Auth)

| Table | Columns | Purpose |
|---|---|---|
| `users` | id, name, email (unique), email_verified, image, language (en / ja / pt), created_at, updated_at | One row per member |
| `sessions` | id, user_id → users, token (unique), expires_at, ip_address, user_agent, created_at, updated_at | One row per logged-in device; deleted on log-out (one device, or all at once) and on a password reset. `created_at` is when that log-in happened: a member without a password confirms a sensitive change with a session at most 10 minutes old |
| `auth_accounts` | id, user_id → users, account_id, provider_id (`credential` or `google`), access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password (hashed), created_at, updated_at | How a member logs in: the password hash, or the Google link |
| `verifications` | id, identifier, value, expires_at, created_at, updated_at | One-time tokens for the address check and the password reset |
| `rate_limits` (2026-12-26) | id, key (unique: address and path), count, last_request (milliseconds since 1970, `BIGINT`) | Sign-in, sign-up and reset tries per visitor address and path (Better Auth's rate limit, CALCULATIONS §14), so every server instance counts the same tries |
| `sign_in_failures` (2026-12-26) | id, email (lower case), failed_at (milliseconds since 1970, `BIGINT`); index `sign_in_failures_by_email (email, failed_at)` | One row per wrong password in the last 15 minutes, for the log-in lock (CALCULATIONS §14), for any address typed, with an account or not. Each new row deletes the rows older than 15 minutes (every address); the 5th row of an address locks it and deletes its rows; a right password, a password reset or deleting the account deletes the address's rows |
| `sign_in_locks` (2026-12-26) | email (primary key, lower case), locked_until (milliseconds since 1970, `BIGINT`) | Addresses locked after 5 wrong passwords, and until when (15 minutes). Ended locks are deleted with the next wrong password (every address), and an address's lock by a right password once it has ended, a password reset or deleting the account |

**Member data (2026-12-25):** `positions`, `user_rules` and `daily_checks` have `user_id → users` (`ON DELETE CASCADE`); `position_sales` and `alerts` belong to a member through their position and are deleted with it (`ON DELETE CASCADE` on `position_id`). A row with no `user_id` is the local workspace: what was saved before accounts, and what the local app saves when nobody is signed in. Indexes: `positions_by_user (user_id, status)`, `checks_by_user (user_id, checked_at)`, unique `rules_per_user (user_id)`, and `rules_local`, which allows one rules row without a member. An existing database is changed on open by `UPGRADES` in `schema.ts`, after `ADDED_COLUMNS`: each step checks first, so it runs once (user_rules loses its `CHECK (id = 1)` and gets an id sequence starting at 2; the two position foreign keys are recreated with `ON DELETE CASCADE`). `claimLocalWorkspace` moves the local workspace to one member (CALCULATIONS §14).

Better Auth reads and writes these through its own pool on the same `DATABASE_URL` ([`src/lib/auth/auth.ts`](../src/lib/auth/auth.ts) maps its models and fields to these snake_case names; a test checks with Better Auth's migration planner that nothing is missing). Unlike the other tables, the times are `TIMESTAMPTZ`, since Better Auth passes dates. Deleting a user deletes their sessions and logins (`ON DELETE CASCADE`). The two lock tables are keyed by address, not by user (addresses without an account are counted too), and written by our own code ([`src/lib/auth/signInLock.ts`](../src/lib/auth/signInLock.ts)) on the app's pool, one wrong password at a time (an advisory lock). The watchlist (still in the browser) and verdict history per member come later. `npm run db:copy` and `db:push` copy the account tables first.

## 2. Why it looks like this

| Choice | Reason |
|---|---|
| **Verdicts are never updated, only added** | The log is a decision journal (ENGINE_SPEC §10, principle 7): each verdict must stay exactly as it was, so it can be judged on what was known at the time. |
| **`engine_versions` table** | Each verdict records which parameter set produced it. When params change, old verdicts still say which rules they followed, and the backtest can compare versions. The parameters include `rulesVersion`, so a rule changed in code is a new version too, and `app_version` keeps the commit each version first ran on (both since 2026-12-31, CALCULATIONS §8). |
| **Inputs in a separate table (`verdict_inputs`)** | The raw data (financials, DCF, macro) is large and rarely read. Keeping it apart keeps the main log fast for lists and charts, while a verdict can still be re-checked or re-run later. |
| **Scores as columns, reasons as JSON** | Scores are filtered and charted (e.g. "all BUYs in October"), so they get columns. Reasons and missing data are only displayed, so JSON is enough. |
| **Split model columns (2026-12-25)** | `score_quality`, `score_expectations` and `caps_json` (the `{gate, to, reason}` list, CALCULATIONS §6.8) are filled only when the verdict came from the split model (`split.enabled`); with it off they stay null, so a row says which model judged it. Added through `ADDED_COLUMNS`, so older rows read null. |
| **`source`: full or screener** | Screener verdicts are quick scores (no news, no price history). Both are useful, but must never be mixed up in the forward test. |
| **`account` on positions** | Owner decision §9.6.2: NISA first, taxable above the limit; tax effects apply only to the taxable part. |
| **`peak_price` on positions** | The trailing stop (the last part of the exit plan, §10.4.2) needs the highest price since buying. |

Indexes: `verdicts (ticker, created_at)` for "latest verdict per stock" (needed by hysteresis, ENGINE_SPEC §5) and `verdicts (created_at, recommendation)` for the monthly forward test against TOPIX.

## 3. Owner decisions (approved 2026-11-19)

1. **Approved:** step-5 tables `stocks`, `engine_versions`, `verdicts`, `verdict_inputs`.
2. **Log screener results too: yes**, with `source = screener`. Each scan then records the whole Nikkei list, which is the best data for the forward test (what did the model say about every stock, not only the ones you opened).
3. **Keep raw inputs: yes**, for now. At roughly 20–50 KB per verdict, even 100 verdicts a day is under 2 GB a year; revisit if it grows.
4. **File:** `data/kabucheck.db`, excluded from git (personal data and large). *Replaced 2026-12-25 by Postgres (§5); the file is kept as a backup and read only by `npm run db:copy`.*

## 5. Engine and setup (as built 2026-12-25; limits and the schema step 2026-12-26)

Code: `src/lib/db/` — `client.ts` (`Db`: `query` with `$1, $2, …` placeholders, `exec`, `transaction`, `close`; `openPostgres` on `pg`), `schema.ts` (`SCHEMA`, `applySchema`), one store per area (`verdictLog.ts`, `researchStore.ts`, `portfolioStore.ts`, `trackStore.ts`, `edinetStore.ts`, `secStore.ts`; every call returns a promise), `instances.ts` (one shared pool for the app).

| Where | Database | Connection |
| --- | --- | --- |
| Your PC: `npm run dev` and the scripts | Postgres 17 in Docker (`docker-compose.yml`, volume `kabucheck-pg`, port 5433) | `DATABASE_URL` in `.env.local` (address in `.env.example`); `npm run db:up` starts it, `npm run db:down` stops it, the data stays in the volume |
| Live site | Neon (02 Tech Stack), not connected yet; steps below | `DATABASE_URL` in Vercel: Neon's pooled connection string, pasted as it is |
| Unit tests | PGlite: Postgres in the test process, one per test file, emptied between tests (`testDb.ts`) | none |
| No `DATABASE_URL` | No database: no verdict log, saved filings, cached research or portfolio; the stock check, screener and simulator still work | — |

**When the database is down:** the app runs without it (no verdict log, saved filings, cached research or portfolio) and tries again: after a failed connection, requests get "no database" at once for 30 seconds (`DB_RETRY_MS`), then the next one reconnects, so a network blip or Neon waking a suspended database never leaves a server without one. A connection attempt gives up after 10 seconds. An idle connection the server closes is logged and replaced on the next query instead of crashing the process (`instances.ts`, `client.ts`).

**Time limit** (since 2026-12-26): one query from the app, through its own pool and Better Auth's, gives up after **30 seconds** (`APP_QUERY_TIMEOUT_MS`, `pg`'s `query_timeout`), so a stuck database can't hold a page or a function open. It is kept on the app's side, which works the same through Neon's pooled address. The scripts have none: copying to Neon in 200-row batches can take longer. A connection is closed instead of going back to the pool when its query timed out or a transaction's `ROLLBACK` failed too, so the next request never gets a broken one (the first error is the one reported).

**Connection string:** Neon's string ends in `?sslmode=require&channel_binding=require`. `pg` 8 already treats `require` as `verify-full` (encrypted, server certificate and host name checked) but warns that `pg` 9 will weaken it, so the app asks for `verify-full` itself; `channel_binding=require` is passed to `pg` as its own option because `pg` doesn't read it from the string (`poolConfig` in `client.ts`). The local Docker address has neither and is used unchanged. Each server process keeps at most 5 connections; Neon's pooled address (host with `-pooler`) shares them across the live site's functions.

**Types:** ids are `INTEGER GENERATED BY DEFAULT AS IDENTITY` (`user_rules` keeps its fixed id 1); numbers are `DOUBLE PRECISION` (Postgres `REAL` would keep only about 7 digits); SEC CIKs are `BIGINT`; dates stay ISO-8601 text in UTC, so they sort as before; JSON columns stay text. The stores turn numbers that `pg` returns as text (`BIGINT`, `COUNT`, `SUM`) back into numbers.

**Schema on open:** the first connection runs `SCHEMA` (every `CREATE TABLE IF NOT EXISTS`, indexes, triggers) and `ADDED_COLUMNS` (`ADD COLUMN IF NOT EXISTS`) in one transaction under an advisory lock, so two processes starting together don't clash. A new column goes in both the `CREATE TABLE` and `ADDED_COLUMNS`; a change to existing rows or constraints goes in `UPGRADES`, which checks first so it runs once.

**Schema as a separate step** (since 2026-12-26, optional): with `DATABASE_SCHEMA_ON_START=false` the app skips the step above and only reads and writes rows. `npm run db:schema` then applies it (tables, indexes, `ADDED_COLUMNS`, `UPGRADES`) to the database at `DATABASE_URL` and lists every table with its row count; safe to run again. Run it with the owner login after every schema change, before the deploy that needs it: `$env:DATABASE_URL = '<owner connection string>'; npm run db:schema`. The live site's `DATABASE_URL` can then be a login that can't create, change or drop tables (ENGINE_SPEC §15). Once, as the owner login (in Neon's SQL editor; the role can also be added under Roles in the console):

```sql
CREATE ROLE kabucheck_app LOGIN PASSWORD '<a long random password>';
GRANT USAGE ON SCHEMA public TO kabucheck_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kabucheck_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kabucheck_app;
-- tables and sequences the owner login creates later get the same rights
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO kabucheck_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO kabucheck_app;
-- optional: the verdict log can only grow (its trigger already refuses both)
REVOKE UPDATE, DELETE ON verdicts FROM kabucheck_app;
```

Then put that login's pooled connection string in Vercel's `DATABASE_URL`, add `DATABASE_SCHEMA_ON_START=false`, and redeploy. `db:push` and `db:schema` keep using the owner login.

**Rules kept from SQLite:** verdicts are append-only (a PL/pgSQL trigger refuses `UPDATE` and `DELETE`); stop and take-profit alerts once per position, a verdict change once per logged verdict (since 2026-12-26) and one counted cohort per month (partial unique indexes; a repeated alert is skipped with `ON CONFLICT DO NOTHING`); a verdict, a sale, a daily-check result, a cohort and a day of EDINET filings are each saved in one transaction. Empty dates sort last in "latest" lookups, as in SQLite (`NULLS LAST`).

**Scripts** (`npm run cohort`, `track-record`, `edinet-check`, `sec-check`, `snapshot`, `demo-snapshot`, `db:copy`, `db:push`, `db:schema`) run under vitest, which doesn't load `.env.local`; they read only `DATABASE_URL` from it (`loadDatabaseUrl`, never the AI key). `cohort`, `track-record`, `edinet-check`, `sec-check`, `db:copy`, `db:push` and `db:schema` stop without a database; `snapshot` and `demo-snapshot` warn and run without saved filings, which can change verdicts, so start Postgres first.

**Moving the old SQLite file across** (`npm run db:copy`, once): copies all 18 tables from `data/kabucheck.db` (or `KABUCHECK_DB_PATH`) into an empty Postgres in one transaction, keeping every id so verdicts, positions, alerts and cohorts still link up, then moves each id sequence past the highest copied id. It refuses a database that already holds rows, so it can't run twice; the SQLite file is opened read-only. Checked 2026-12-25 on the owner's file: every table's row count matches (5,348 verdicts, 10,850 EDINET documents, 225 saved filings, 30 SEC filings, 1 cohort), and every company's saved EDINET report and SEC figures read back the same.

**Moving to Neon** (`npm run db:push`, once): copies all 25 tables (`COPY_ORDER` in `copyDatabase.ts`) from the local Postgres (`DATABASE_URL`) into the empty database at `TARGET_DATABASE_URL`, the same way as `db:copy`: tables created first, ids kept, sequences moved on, one transaction, refused when the target already holds rows or is the same database as the source. Afterwards it counts every table again on the target and fails if a count differs. The target address is given for that one command only and never saved in `.env.local`. Checked 2026-12-25 into a second database on the local server: 16,000+ rows in about 4 seconds, every count and a checksum over all verdicts identical, a second run refused.

Steps (owner and Claude, once):

1. **Neon** (owner): create a project on the free plan, Postgres 17, in the region next to the live site's functions (Vercel → Settings → Functions; without a `vercel.json` they run in Washington, D.C., `iad1`, so Neon's AWS US East 1). Copy the **pooled** connection string.
2. **Copy** (on the owner's PC, Docker running): `$env:TARGET_DATABASE_URL = '<pooled string>'; npm run db:push`, then close that terminal so the address isn't kept.
3. **Vercel** (owner): add `DATABASE_URL` = the same string for Production (and Preview only if previews may write to the same database), then redeploy.
4. **Check:** open a stock on the live site; a new row appears in `verdicts` on Neon (Neon's SQL editor: `SELECT id, ticker, recommendation, created_at FROM verdicts ORDER BY id DESC LIMIT 5`).

What the live site does once it has a database: CALCULATIONS §1.2.
