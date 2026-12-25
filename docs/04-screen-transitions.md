---
aside: false
---

# Screen Transitions

| Item | Value |
| --- | --- |
| Document | 04 Screen Transitions |
| Version | 1.4 |
| Updated | 2026-12-25 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md), [03 Business Flow](./03-business-flow.md) |

This document lists every screen of KabuCheck, how users move between them, and what each screen shows, in order. It is the basis for the wireframes and for the Figma designs in 05 Design. What each screen must do is in [01 Requirements Definition](./01-requirements.md).

## 1. Screen list

"Today" describes the app as built on 2026-12-11. "Local only" means the screen works on the developer's machine but is switched off on the public site until accounts exist (phase 2).

| Screen | URL | Role | Phase | Today |
|---|---|---|---|---|
| Home: search and market overview | `/` | All | 1 | Built |
| Stock check | `/stock/{ticker}` | All | 1 | Built, at `/?ticker=` for now (two-column layout, #24) |
| Screener | `/screener` | All (members: own list) | 1, 2 | Nikkei 225 scan built |
| Sign up | `/signup` | Not logged in | 2 | Not built |
| Log in | `/login` | Not logged in | 2 | Not built |
| Reset password | `/reset-password` | Not logged in | 2 | Not built |
| My Page | `/me` | Member | 2 | Not built |
| Watchlist | `/watchlist` | Member | 2 | Button on Stock check only, saved in the browser |
| Portfolio | `/portfolio` | Member | 2 | Built, local only |
| Alerts | `/alerts` | Member | 2 | Part of Portfolio today |
| Investment rules | `/rules` | Member | 2 | Part of Portfolio today |
| Verdict history | `/history` | Member | 2 | Stored, no screen |
| Analysis settings | `/settings/analysis` | Member | 2 | Not built |
| Account settings | `/settings/account` | Member | 2 | Not built |
| Track record vs TOPIX | `/track-record` | All | 3 | Built, local only |
| Profit simulator | `/simulator` | All | 1 | Built |
| How it works | `/how-it-works` | All | 1 | Built (#26) |
| Terms of use and privacy policy | `/legal` | All | 2 | Built (#29); `/legal#terms`, `/legal#privacy` |

### Dialogs

Pop-ups that open over a screen. On mobile they open as bottom sheets.

| Dialog | Opened from |
|---|---|
| Add or edit alert | Stock check, Watchlist, Portfolio, Alerts |
| Add holding | Stock check (BUY card), Portfolio |
| Edit holding, record a sale | Portfolio |
| Delete (holding, alert, watchlist stock), with undo | Watchlist, Portfolio, Alerts |
| Discard unsaved changes? | Investment rules, Analysis settings, Account settings |
| Delete account and all data | Account settings |

Short messages after an action (saved, deleted, failed) are listed in 12 Error Handling.

## 2. Transitions

<a href="/stock-verdict/diagrams/screen-transitions.drawio.svg" target="_blank"><img src="/diagrams/screen-transitions.drawio.svg" alt="Screen transitions"></a>

The diagram shows the main paths. Header and footer links, available on every screen, are listed below instead of drawn.

- **Header on every screen:** logo (to Home, or My Page for members), search box (to Stock check), Screener, How it works, Track record, Simulator; for members also My Page, Watchlist, Portfolio, Alerts and the account menu (Verdict history, Analysis settings, Account settings, log out); when not logged in, Log in and Sign up. Language switch EN / JA / PT.
- **Footer on every screen:** "KabuCheck provides information, not financial advice." (01 §6) and a link to Terms of use and privacy policy.
- **Someone not logged in tries a member feature** (watchlist, holding, alert): Log in, then back to the same stock with the action done (03 Business Flow, "Sign-up and login").
- **Stock links** anywhere (screener rows, watchlist, holdings, alerts, history) open Stock check for that ticker. Stock check gets its own URL so a verdict can be bookmarked and shared.

## 3. Screen contents

Blocks are listed top to bottom as on desktop. On mobile the same blocks stack in the same order; side-by-side cards become one column, and tables become cards (one stock per card).

### Home

1. Title and one-line purpose.
2. Search box with suggestions while typing (ticker or company name, US and Tokyo).
3. Market overview: Nikkei 225, TOPIX, S&P 500, Nasdaq, Dow, VIX, USD/JPY, each with value and change; market condition (favourable / neutral / unfavourable) and what it means for verdicts ("BUY needs an extra 5% discount").
4. Links to the Screener and the Track record.
5. Members: shortcut to My Page (members normally land there after login).

### Stock check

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
| 7 | Warnings | Missing data, figures that look wrong, figures corrected from the annual report (EDINET / SEC), member rule breaks |
| 8 | Dividend | Dividend per year and yield, or "no dividend"; note when sources disagree |

**Below, in tabs:**

| Tab | Blocks |
| --- | --- |
| Overview | AI summary (loads after the verdict) · Reasons for and against · Five-year record from the annual reports · Known events (AI research) · What moves this company · Three investor lenses (Buffett, Graham, Lynch) side by side · Key metrics (with Yahoo's figure where ours differs) · Japan 6 gates (Tokyo stocks) · Analyst consensus · Technical signals · DCF sensitivity |
| Why this verdict | Step-by-step explanation of the scores and gates · with the split model on: Quality, Value and Expectations, the blended overall and every gate that held the verdict down |
| Chart | Price chart with moving averages |
| Financials | Key metrics · Value measures (FCF yield, EV / operating profit, usual P/E, P/B under 1 note; display only) · Income statement, balance sheet, cash flow by year and quarter |
| Market and news | Market condition, upcoming economic and earnings dates, news |
| How it works | How each score is calculated |

**Example data for the wireframes** (Nikkei 225 scan of 2026-12-10, rounded):

| | CyberAgent (4751.T) | Toyota (7203.T) |
| --- | --- | --- |
| Verdict | BUY | WAIT |
| Score / confidence | 6.7 / 55% | 6.2 / 61% |
| Price | ¥1,291 | ¥3,373 |
| Fair value (bear – bull) | ¥2,179 (¥1,706 – ¥2,585) | ¥5,425 (¥4,119 – ¥6,161) |
| Upside / upside vs downside | +69% / 3.4 : 1 | +61% / 3.0 : 1 |
| Exit levels | ¥2,179 · ¥2,397 · stop ¥1,032 | — (shown, but no BUY) |

### Screener

1. Choice of list: Nikkei 225 (everyone), my watchlist and my own list (members).
2. Scan button and progress (the scan takes about 2–3 minutes for 225 stocks).
3. Basket: the BUY stocks as one equal-weight list.
4. Results table, BUY first: verdict, score, ticker, company, price, fair value, upside. Row → Stock check.

### Sign up, Log in, Reset password

Standard forms: email and password, or Google; accept the terms of use and privacy policy; email verification message, after which the user logs in; "forgot password". After login: back to where the user came from, otherwise My Page.

### My Page

1. Portfolio summary: total value, profit/loss, each holding's verdict.
2. Watchlist stocks whose verdict changed since the last visit.
3. Triggered alerts and upcoming earnings dates of followed stocks.
4. Recently checked stocks.

### Watchlist

Table of followed stocks: verdict, score, price, fair value, upside, verdict change since added; remove; add alert; row → Stock check. "Scan my watchlist" → Screener.

### Portfolio

1. Triggered alerts for holdings, phrased as the member's own rules and risk levels ("your 10% trailing stop was hit"), never "sell now".
2. Holdings table: stock, shares, buy price and date, price, profit/loss, current verdict, stop and take-profit levels; record a sale; edit; delete.
3. Risk: value in yen including cash, loss if every stop is hit, largest stock and sector weights against the member's limits.
4. Add holding (pop-up).
5. Phase 3: advice per holding (hold, add, reduce, exit) from the position layer; leave a placeholder column.

### Alerts

All alerts in one list: stock, condition (price above / below, verdict change, earnings date), status, triggered date; add, edit, delete.

### Investment rules

The member's own limits: maximum position size, maximum sector weight, minimum margin of safety, stop-loss and trailing stop, take-profit steps. Today these sit in the portfolio page.

### Verdict history

Past verdicts: date, stock, verdict, score, price, settings used; filter by stock; row → that day's verdict details. Shows whether a change came from the market or from the member's settings.

### Analysis settings

1. Weights and thresholds, each next to its default.
2. Own formulas from the available metrics.
3. Preview on a chosen stock before saving: verdict and scores with the default and with the change.
4. Reset one or all.

### Account settings

Profile, email, password, language; delete account and all data.

### Track record vs TOPIX

1. Summary: all counted monthly cohorts against TOPIX at 6 and 12 months, and per engine version; the result is judged only after 12 cohorts and 30 BUYs.
2. One card per cohort: date, stocks, return vs TOPIX, stops hit.

### Profit simulator

Inputs: Japanese or US stock, NISA or taxable account, shares, buy and sale price, dividend, fees, and for US stocks the USD/JPY rate at purchase and at sale. Result in yen: cost, proceeds, fees, gain, dividends, US withholding (10%), Japanese tax (20.315%, none in NISA), net result and the break-even sale price. Opened from Stock check with the stock filled in.

### How it works

The verdict explained step by step: data used, the six scores, the BUY conditions, fair value, exit plan, confidence, the investor lenses and the member's own settings. Each step has a worked example on a real stock next to it, and a switch shows the formulas. A notice at the top says the formulas are under review and links to the change log. Linked from the header, the "How it works" tab of Stock check and Analysis settings.

### Terms of use and privacy policy

The terms of use and the privacy policy (how personal data is stored and deleted, under Japan's APPI), on one page with one effective date and a sticky "On this page" menu from 1,024 px. Linked from the footer (Terms of use → `#terms`, Privacy policy → `#privacy`) and, once accounts exist, from Sign up. Built 2026-12-25 (#29); the wording is the owner's to review, and the date changes with every change of wording.

## 4. States every screen needs

| State | What the user sees |
| --- | --- |
| Loading | Stock check: "Analyzing {ticker}…" with what is being fetched; the verdict appears within 4 seconds and the AI summary follows |
| Partly missing data | The verdict with a "less detail" label and the missing items listed (01 §5) |
| Source unavailable | The last saved figures with their date, or a clear error and retry |
| Empty | First-time member: empty watchlist, portfolio and alerts with one action each ("Add your first stock") |
| Not found | Unknown ticker: suggestions from the search |

### Full-page error screens

When a whole page can't be shown, one error screen takes its place inside the usual header and footer (Figma 01, section ④ Errors; built in #30, light and dark). Each says what happened and what to do next; the raw error is never shown. All eight use one component (`ErrorScreen`) with a variant per case.

| Case | Title | Buttons |
| --- | --- | --- |
| 404 Not found | This page doesn't exist | Go to Home |
| 401 Not logged in | Log in to see this page | Log in (once accounts exist), Go to Home |
| 403 No access | You don't have access to this page | Go to Home |
| 429 Too many requests | Too many requests at once | Try again, Go to Home |
| 500 Server error | Something went wrong on our side (with the error ID) | Try again, Go to Home |
| 503 Maintenance | We're updating KabuCheck | Try again |
| 504 Timeout | This page took too long to load | Try again, Go to Home |
| Offline | You're offline; the page loads again by itself once the connection is back | Try again |

Which one appears: an unknown URL shows 404; any other error that stops a page shows offline when the browser has no connection, else the case for the HTTP status the error carries (401, 403, 404, 429, 503, 504), a timeout by name, and otherwise 500. Errors thrown on the server reach the browser without details, so they show 500 with the error ID. A failed stock check keeps its own states under the search (Home, #23).

## 5. Differences from today's app

Changes the designs should include; the code follows once the designs are approved.

1. Stock check gets its own URL (`/stock/{ticker}`); today it replaces the home page content.
2. Navigation moves into one header; today the home page has a row of links and the other pages have none.
3. The three scores and "what stops a BUY" (blocks 3 and 4 of Stock check) are built in the engine but not shown yet (switched off until the owner approves the new verdict model).
4. The Japan 6 gates are calculated but not shown anywhere today.
5. Alerts and investment rules move out of the portfolio page into Alerts and Investment rules.
6. The watchlist gets its own screen and is stored per member instead of in the browser.

## 6. Decisions and open issues

Decided on 2026-12-11:

- The profit simulator is part of phase 1.
- The track record is public: anyone can see how past BUY verdicts did against TOPIX.
- Sign-up requires accepting the terms of use and the privacy policy.

Still open, tracked in [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements):

1. Phase 3 position advice (hold, add, reduce, exit) changes Portfolio; the column is a placeholder until it is designed in the engine.
2. Mobile: the Stock check tabs become a scrolling page with section links, or stay as tabs.
3. The earlier wireframe (December 2026) is replaced by the Figma design (05 Design).
