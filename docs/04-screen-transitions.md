---
aside: false
---

# Screen Transitions

| Item | Value |
| --- | --- |
| Document | 04 Screen Transitions |
| Version | 1.0 |
| Updated | 2026-12-11 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md), [03 Business Flow](./03-business-flow.md) |

This document lists every screen of KabuCheck, how users move between them, and what each screen shows, in order. It is the basis for the wireframes and for the Figma designs in 05 Design. Requirement IDs (F-…) refer to [01 Requirements Definition](./01-requirements.md).

## 1. Screen list

"Today" describes the app as built on 2026-12-11. "Local only" means the screen works on the developer's machine but is switched off on the public site until accounts exist (phase 2).

| ID | Screen | URL | Role | Phase | Requirements | Today |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | Home: search and market overview | `/` | All | 1 | F-CHK-01, F-MKT-01, F-MKT-02 | Built |
| S-02 | Stock check | `/stock/{ticker}` | All | 1 | F-CHK-02 – F-CHK-10 | Built, shown on `/` (no own URL yet) |
| S-03 | Screener | `/screener` | All (members: own list) | 1, 2 | F-SCR-01 – F-SCR-03 | Nikkei 225 scan built |
| S-04 | Sign up | `/signup` | Not logged in | 2 | F-ACC-01, F-ACC-02 | Not built |
| S-05 | Log in | `/login` | Not logged in | 2 | F-ACC-03 | Not built |
| S-06 | Reset password | `/reset-password` | Not logged in | 2 | F-ACC-04 | Not built |
| S-07 | My Page | `/me` | Member | 2 | F-MYP-01 – F-MYP-05 | Not built |
| S-08 | Watchlist | `/watchlist` | Member | 2 | F-WAT-01 | Button on S-02 only, saved in the browser |
| S-09 | Portfolio | `/portfolio` | Member | 2 | F-POR-01, F-POR-02 | Built, local only |
| S-10 | Alerts | `/alerts` | Member | 2 | F-ALT-01 – F-ALT-03 | Part of S-09 today |
| S-11 | Investment rules | `/rules` | Member | 2 | F-RUL-01 | Part of S-09 today |
| S-12 | Verdict history | `/history` | Member | 2 | F-HIS-01 | Stored, no screen |
| S-13 | Analysis settings | `/settings/analysis` | Member | 2 | F-SET-01 – F-SET-06 | Not built |
| S-14 | Account settings | `/settings/account` | Member | 2 | F-ACC-05, F-ACC-06 | Not built |
| S-15 | Track record vs TOPIX | `/track-record` | All | 3 | F-TRK-01 | Built, local only |
| S-16 | Profit simulator | `/simulator` | All | 1 | F-SIM-01 | Built |
| S-17 | Terms of use and privacy policy | `/legal` | All | 2 | F-LEG-01 | Not built |

### Dialogs

Pop-ups that open over a screen. On mobile they open as bottom sheets.

| ID | Dialog | Opened from |
| --- | --- | --- |
| M-01 | Add or edit alert | S-02, S-08, S-09, S-10 |
| M-02 | Add holding | S-02 (BUY card), S-09 |
| M-03 | Edit holding, record a sale | S-09 |
| M-04 | Delete (holding, alert, watchlist stock), with undo | S-08, S-09, S-10 |
| M-05 | Discard unsaved changes? | S-11, S-13, S-14 |
| M-06 | Delete account and all data | S-14 |

Short messages after an action (saved, deleted, failed) are listed in 12 Error Handling.

## 2. Transitions

<a href="/stock-verdict/diagrams/screen-transitions.drawio.svg" target="_blank"><img src="/diagrams/screen-transitions.drawio.svg" alt="Screen transitions"></a>

The diagram shows the main paths. Header and footer links, available on every screen, are listed below instead of drawn.

- **Header on every screen:** logo (to S-01, or S-07 for members), search box (to S-02), Screener, Track record, Simulator; for members also My Page, Watchlist, Portfolio, Alerts and the account menu (S-12 – S-14, log out); when not logged in, Log in and Sign up. Language switch EN / JA / PT.
- **Footer on every screen:** "KabuCheck provides information, not financial advice." (01 §6) and a link to S-17.
- **Someone not logged in tries a member feature** (watchlist, holding, alert): S-05 Log in, then back to the same stock with the action done (03 Business Flow, "Sign-up and login").
- **Stock links** anywhere (screener rows, watchlist, holdings, alerts, history) open S-02 for that ticker. S-02 gets its own URL so a verdict can be bookmarked and shared.

## 3. Screen contents

Blocks are listed top to bottom as on desktop. On mobile the same blocks stack in the same order; side-by-side cards become one column, and tables become cards (one stock per card).

### S-01 Home

1. Title and one-line purpose.
2. Search box with suggestions while typing (ticker or company name, US and Tokyo).
3. Market overview: Nikkei 225, TOPIX, S&P 500, Nasdaq, Dow, VIX, USD/JPY, each with value and change; market condition (favourable / neutral / unfavourable) and what it means for verdicts ("BUY needs an extra 5% discount").
4. Links to the Screener and the Track record.
5. Members: shortcut to My Page (members normally land there after login).

### S-02 Stock check

The most important screen. The top part answers "what is the verdict and why"; everything below supports it.

**Top part (first screen without scrolling on desktop):**

| # | Block | Contents |
| --- | --- | --- |
| 1 | Stock header | Company name, ticker, market, sector; price and the date of the close the verdict is judged on; add to watchlist; add alert (members) |
| 2 | Verdict | BUY / WAIT / AVOID in words and colour; score 0–10; confidence %; Lynch category |
| 3 | Three scores | Quality, Value and Expectations, each 0–10 with a short label ("high Expectations: the price already assumes good news") |
| 4 | What stops a BUY | For WAIT and AVOID: the gates that held the verdict down, one line each ("Price is above Buy Below", "Upside vs downside 1.8 : 1 is below 2 : 1"). Empty for BUY |
| 5 | Price and value | One bar: bear value – fair value – bull value, with today's price and Buy Below marked; upside %; upside vs downside ratio. When there is no fair value: why (for example "profit not from operations") |
| 6 | Exit levels | Take profit 1 (fair value), take profit 2 (fair value + 10%), stop (20% under the price, on weekly closes). Members with a BUY: "your size" from their own rules. Falling price: "buy in steps or wait for the trend" warning |
| 7 | Warnings | Missing data, figures that look wrong, figures corrected from the annual report (EDINET / SEC), member rule breaks (F-CHK-10) |
| 8 | Dividend | Dividend per year and yield, or "no dividend"; note when sources disagree |

**Below, in tabs:**

| Tab | Blocks |
| --- | --- |
| Overview | AI summary (loads after the verdict, F-CHK-08) · Reasons for and against · Five-year record from the annual reports · Known events (AI research) · What moves this company · Three investor lenses (Buffett, Graham, Lynch) side by side · Key metrics (with Yahoo's figure where ours differs) · Japan 6 gates (Tokyo stocks) · Analyst consensus · Technical signals · DCF sensitivity |
| Why this verdict | Step-by-step explanation of the scores and gates |
| Chart | Price chart with moving averages |
| Financials | Income statement, balance sheet, cash flow by year and quarter |
| Market and news | Market condition, upcoming economic and earnings dates, news |
| How it works | How each score is calculated (F-CHK-07) |

**Example data for the wireframes** (Nikkei 225 scan of 2026-12-10, rounded):

| | CyberAgent (4751.T) | Toyota (7203.T) |
| --- | --- | --- |
| Verdict | BUY | WAIT |
| Score / confidence | 6.7 / 55% | 6.2 / 61% |
| Price | ¥1,291 | ¥3,373 |
| Fair value (bear – bull) | ¥2,179 (¥1,706 – ¥2,585) | ¥5,425 (¥4,119 – ¥6,161) |
| Upside / upside vs downside | +69% / 3.4 : 1 | +61% / 3.0 : 1 |
| Exit levels | ¥2,179 · ¥2,397 · stop ¥1,032 | — (shown, but no BUY) |

### S-03 Screener

1. Choice of list: Nikkei 225 (everyone), my watchlist and my own list (members, F-SCR-02, F-SCR-03).
2. Scan button and progress (the scan takes about 2–3 minutes for 225 stocks).
3. Basket: the BUY stocks as one equal-weight list.
4. Results table, BUY first: verdict, score, ticker, company, price, fair value, upside. Row → S-02.

### S-04 – S-06 Sign up, Log in, Reset password

Standard forms: email and password, or Google (F-ACC-01); accept the terms of use and privacy policy (F-LEG-01); email verification message (F-ACC-02), after which the user logs in; "forgot password" (F-ACC-04). After login: back to where the user came from, otherwise S-07.

### S-07 My Page

1. Portfolio summary: total value, profit/loss, each holding's verdict (F-MYP-02).
2. Watchlist stocks whose verdict changed since the last visit (F-MYP-03).
3. Triggered alerts and upcoming earnings dates of followed stocks (F-MYP-04).
4. Recently checked stocks (F-MYP-05).

### S-08 Watchlist

Table of followed stocks: verdict, score, price, fair value, upside, verdict change since added; remove; add alert; row → S-02. "Scan my watchlist" → S-03.

### S-09 Portfolio

1. Triggered alerts for holdings, phrased as the member's own rules and risk levels ("your 10% trailing stop was hit"), never "sell now".
2. Holdings table: stock, shares, buy price and date, price, profit/loss, current verdict, stop and take-profit levels; record a sale; edit; delete.
3. Risk: value in yen including cash, loss if every stop is hit, largest stock and sector weights against the member's limits.
4. Add holding (pop-up).
5. Phase 3: advice per holding (hold, add, reduce, exit) from the position layer; leave a placeholder column.

### S-10 Alerts

All alerts in one list (F-ALT-02): stock, condition (price above / below, verdict change, earnings date), status, triggered date; add, edit, delete.

### S-11 Investment rules

The member's own limits (F-RUL-01): maximum position size, maximum sector weight, minimum margin of safety, stop-loss and trailing stop, take-profit steps. Today these sit in the portfolio page.

### S-12 Verdict history

Past verdicts (F-HIS-01): date, stock, verdict, score, price, settings used; filter by stock; row → that day's verdict details. Shows whether a change came from the market or from the member's settings.

### S-13 Analysis settings

1. Weights and thresholds, each next to its default (F-SET-01, F-SET-02).
2. Own formulas from the available metrics (F-SET-03).
3. Preview on a chosen stock before saving: verdict and scores with the default and with the change (F-SET-04).
4. Reset one or all (F-SET-05).

### S-14 Account settings

Profile, email, password, language; delete account and all data (F-ACC-05, F-ACC-06).

### S-15 Track record vs TOPIX

1. Summary: all counted monthly cohorts against TOPIX at 6 and 12 months, and per engine version; the result is judged only after 12 cohorts and 30 BUYs.
2. One card per cohort: date, stocks, return vs TOPIX, stops hit.

### S-16 Profit simulator

Inputs: Japanese or US stock, NISA or taxable account, shares, buy and sale price, dividend, fees, and for US stocks the USD/JPY rate at purchase and at sale. Result in yen: cost, proceeds, fees, gain, dividends, US withholding (10%), Japanese tax (20.315%, none in NISA), net result and the break-even sale price. Opened from S-02 with the stock filled in.

### S-17 Terms of use and privacy policy

The terms of use and the privacy policy (how personal data is stored and deleted, under Japan's APPI), each with its effective date. Linked from the footer and from S-04.

## 4. States every screen needs

| State | What the user sees |
| --- | --- |
| Loading | S-02: "Analyzing {ticker}…" with what is being fetched; the verdict appears within 4 seconds and the AI summary follows |
| Partly missing data | The verdict with a "less detail" label and the missing items listed (01 §5) |
| Source unavailable | The last saved figures with their date, or a clear error and retry |
| Empty | First-time member: empty watchlist, portfolio and alerts with one action each ("Add your first stock") |
| Not found | Unknown ticker: suggestions from the search |

## 5. Differences from today's app

Changes the designs should include; the code follows once the designs are approved.

1. Stock check gets its own URL (`/stock/{ticker}`); today it replaces the home page content.
2. Navigation moves into one header; today the home page has a row of links and the other pages have none.
3. The three scores and "what stops a BUY" (blocks 3 and 4 of S-02) are built in the engine but not shown yet (switched off until the owner approves the new verdict model).
4. The Japan 6 gates are calculated but not shown anywhere today.
5. Alerts and investment rules move out of the portfolio page into S-10 and S-11.
6. The watchlist gets its own screen and is stored per member instead of in the browser.

## 6. Decisions and open issues

Decided on 2026-12-11:

- The profit simulator (S-16) is part of phase 1 (F-SIM-01).
- The track record (S-15) is public: anyone can see how past BUY verdicts did against TOPIX (F-TRK-01).
- Sign-up requires accepting the terms of use and the privacy policy (S-17, F-LEG-01).

Still open, tracked in [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements):

1. Phase 3 position advice (hold, add, reduce, exit) changes S-09; the column is a placeholder until it is designed in the engine.
2. Mobile: the S-02 tabs become a scrolling page with section links, or stay as tabs.
3. The earlier wireframe (December 2026) uses an older numbering; it is redrawn with these screen IDs.
