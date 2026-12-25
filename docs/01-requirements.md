# Requirements Definition

| Item | Value |
| --- | --- |
| Document | 01 Requirements Definition |
| Version | 1.4 |
| Updated | 2026-12-25 |
| Owner | Hayato Yano (PM) |

## 1. Overview

KabuCheck is a web service that gives individual investors a clear, explained verdict on US and Japanese stocks: BUY, WAIT or AVOID, with a score, an estimated fair value, a buy price and exit levels.

### 1-1. Purpose

- Give individual investors a consistent, professional-style framework for buying and selling decisions.
- Explain every verdict in plain language, so users understand the reasons and not only the result.
- Help users follow their stocks over time: watchlist, holdings, alerts and their own investment rules.

### 1-2. Background

| Current problem | What KabuCheck provides |
| --- | --- |
| Decisions are based on gut feeling, social media tips or outdated articles | One consistent framework applied to every stock |
| Professional tools (analyst teams, data terminals) are out of reach for individuals | Professional-style analysis in seconds |
| Scores in other apps are black boxes | Every score shows its reasons |
| Cheap-looking stocks are often cheap for a reason | Business quality is checked before price; cheapness alone never gives BUY |
| Most tools support English only | English, Japanese and Portuguese |

### 1-3. Target users

- Individual investors in Japanese (Tokyo Stock Exchange) and US stocks.
- Investment style: growth at a reasonable price. Users buy quality businesses below their real worth and hold for 6–24 months.
- Not intended for day trading.

## 2. User roles

KabuCheck has two kinds of user: people who are not logged in, and members. Stock analysis is open to everyone. Members get a personal workspace: their own data, settings and formulas, which no other user can see or change.

| Role | Description | Can use |
| --- | --- | --- |
| Not logged in | Anyone using KabuCheck without an account, or before logging in | Stock check, market overview and screener, with the default settings |
| Member | Registered user who is logged in | Everything that is open to everyone, plus My Page, watchlist, portfolio, alerts, investment rules, verdict history, custom analysis settings and account settings |

## 3. Functional requirements

Requirements are grouped by feature area. Each shows who can use it and the release phase it belongs to (section 7).

### 3-1. Account

| Requirement | Role | Phase |
|---|---|---|
| Users can sign up and log in with email and password, or with a Google account. No other login methods at launch: Apple comes only with a native iPhone app (phase 4), LINE may be added later | Not logged in | 2 |
| Users verify their email address before first login | Not logged in | 2 |
| Users can log in and log out | All | 2 |
| Members stay logged in for 30 days after their last visit; each visit starts the 30 days again. There is no "keep me logged in" checkbox | Member | 2 |
| Members can log out on all devices at once | Member | 2 |
| Members confirm their password (Google members: log in with Google again) before changing their email or password, or deleting their account | Member | 2 |
| Users can reset a forgotten password by email | Not logged in | 2 |
| Members can change their profile, email, password and language | Member | 2 |
| Members can delete their account and all their data | Member | 2 |

### 3-2. My Page

| Requirement | Role | Phase |
|---|---|---|
| After login, members land on My Page | Member | 2 |
| My Page shows a portfolio summary: total value, profit/loss and the verdict of each holding | Member | 2 |
| My Page lists watchlist stocks whose verdict changed since the last visit | Member | 2 |
| My Page shows alerts that were triggered and upcoming earnings dates for followed stocks | Member | 2 |
| My Page shows recently checked stocks | Member | 2 |

### 3-3. Stock check

| Requirement | Role | Phase |
|---|---|---|
| Users can search by ticker or company name, with suggestions while typing | All | 1 |
| The system shows a verdict (BUY, WAIT or AVOID), a score from 0 to 10 and a confidence level | All | 1 |
| The system shows the reasons for the verdict in plain language, positive and negative | All | 1 |
| The system shows an estimated fair value, a suggested buy price and exit levels | All | 1 |
| The system shows how three investor styles (Buffett, Graham, Lynch) judge the stock | All | 1 |
| The system shows the price chart, financial statements, news and upcoming events | All | 1 |
| The system explains how each score is calculated | All | 1 |
| The system shows an AI-written summary in the user's language | All | 1 |
| The system warns when data is missing, confidence is low or the price is falling sharply | All | 1 |
| Members see warnings when a stock breaks one of their investment rules | Member | 2 |

### 3-4. Market overview

| Requirement | Role | Phase |
|---|---|---|
| The system shows major indices (Nikkei 225, TOPIX, S&P 500, Nasdaq), volatility and USD/JPY | All | 1 |
| The system shows the market condition (favourable, neutral, unfavourable) and how it affects verdicts | All | 1 |

### 3-5. Screener

| Requirement | Role | Phase |
|---|---|---|
| Users can scan a list of liquid Nikkei 225 stocks and see results ranked with BUY first | All | 1 |
| Members can scan their own watchlist | Member | 2 |
| Members can edit the stock list their screener uses | Member | 2 |

### 3-6. Watchlist and portfolio

| Requirement | Role | Phase |
|---|---|---|
| Members can add and remove stocks on a watchlist and see each stock's current verdict | Member | 2 |
| Members can record holdings (buy price, shares, buy date) and edit or delete them | Member | 2 |
| The system shows profit/loss and the current verdict for each holding | Member | 2 |

### 3-7. Alerts

| Requirement | Role | Phase |
|---|---|---|
| Members can set alerts on price (above or below a level), verdict change and earnings date | Member | 2 |
| Members can see, edit and delete all their alerts in one place | Member | 2 |
| Alerts are checked once after each market close (Tokyo 15:30 JST, New York 16:00 ET) by a scheduled run for every member, whether or not they open the app. Every alert, including price levels, is judged on the closing price; there are no checks during market hours | Member | 2 |
| Triggered alerts are shown in the app | Member | 2 |
| Triggered alerts are also sent by email | Member | 3 |

### 3-8. Custom analysis settings

Each member can tune how KabuCheck judges stocks. People who are not logged in, and new members, use the default settings defined in the Specification Rules List.

| Requirement | Role | Phase |
|---|---|---|
| Members can change the weight of each score dimension (valuation, financials, health, technical, macro, news). Each weight is 0–50%, and together they add up to 100% | Member | 2 |
| Members can make the verdict gates stricter than the default, never looser: BUY quality 5.5–8, BUY valuation 8–10, reward-to-risk 2–4 (to 1), AVOID quality 3–4 (at least 1 below the BUY quality). So a member's settings can turn a default BUY into WAIT, but never a default WAIT into BUY. Weights change the score and confidence shown, not the verdict | Member | 2 |
| Members can add their own rule-style formulas: a metric from a fixed list, an operator (≥, ≤, >, <, between), a value and −2 to +2 points, for example "dividend yield ≥ 3% → +1". Together they move the 0–10 score by at most ±2. They never change the gates, so a formula cannot turn a stock with a data warning or a weak business into a BUY. Missing data scores 0 points. There are no free-form expressions | Member | 3 |
| Members can preview how a change affects the verdict of a chosen stock before saving | Member | 2 |
| Members can reset any setting, or all settings, to the default | Member | 2 |
| Each verdict shows which settings differ from the default | Member | 2 |
| A verdict made with a member's own settings or formulas is labelled as theirs, and KabuCheck's default verdict is shown next to it | Member | 2 |

### 3-9. Investment rules and history

| Requirement | Role | Phase |
|---|---|---|
| Members can set their own rules, for example a maximum position size or a minimum margin of safety | Member | 2 |
| The system keeps each member's past verdicts with date, price and the settings used, so decisions can be reviewed later | Member | 2 |

### 3-10. Tools, transparency and legal

| Requirement | Role | Phase |
|---|---|---|
| Users can simulate a trade in yen: shares, buy and sale price, dividends, fees, NISA or taxable account, and for US stocks the exchange rate; the result shows tax and the break-even price | All | 1 |
| Anyone can read how the verdict works in plain words, with a worked example on a real stock and, on request, the formulas | All | 1 |
| Anyone can see how past BUY verdicts performed against TOPIX, judged by rules fixed in advance | All | 3 |
| Users can read the terms of use and the privacy policy, and must accept them when signing up | All | 2 |

### 3-11. Member limits

| Item | Limit per member |
| --- | --- |
| Watchlist | 50 stocks |
| Holdings | 50 |
| Alerts | 50 |
| Custom formulas | 5 |

The lists show how many are used ("12 of 50"). Trying to add more than the limit shows a message saying what to remove. The limits keep the scheduled check within the data and AI budgets, and can be raised later.

## 4. Data managed

Member data is stored on the server and linked to the member's account, so it is available on any device. Market data comes from external sources and is cached on the server.

| Data | Contents | Owner |
| --- | --- | --- |
| User | Name, email, login method, language | Member |
| Analysis settings | Weights, thresholds, gate values, custom formulas, screener stock list | Member |
| Watchlist | Followed stocks | Member |
| Holding | Stock, buy price, shares, buy date | Member |
| Alert | Stock, condition, status, triggered date | Member |
| Investment rule | Rule type and limit | Member |
| Verdict history | Stock, verdict, score, price, date, settings used | Member |
| Stock master | Ticker, company name, market, sector | System |
| Default settings | Default weights, thresholds, gates and formulas | System |
| Market data | Prices, financial statements, analyst consensus, news, events | External sources (cached) |
| Analysis result | Scores, verdict, fair value, reasons | System (calculated with the member's settings) |

External data sources: Yahoo Finance (prices, financials, news, events) and EDINET, the Financial Services Agency's disclosure system (Japanese annual reports). AI summaries are generated with the Claude API.

## 5. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | A verdict is shown within 4 seconds. The AI summary loads afterwards and never delays the verdict |
| Reliability | If a data source fails, the verdict is still shown with less detail and a clear label. Missing data lowers confidence |
| Data freshness | Prices are current at the time of each check. Filings are fetched once and updated when new ones are published |
| Languages | All screens, messages and AI summaries in English, Japanese and Portuguese |
| Devices | Desktop and mobile browsers, with layouts for both |
| Accessibility | Verdicts are shown in words as well as colour. All functions can be used with a keyboard |
| Explainability | Every score can be traced to its inputs and thresholds |
| Quality | Automated tests and checks run on every code change before release |
| Availability | Target 99% monthly uptime, excluding announced maintenance |

## 6. Security

| Area | Requirement |
| --- | --- |
| Authentication | Passwords are stored hashed. Google login uses OAuth. Sessions end after 30 days without a visit. Members can log out on all devices. Changing the email or password, or deleting the account, needs the password again (section 3-1) |
| Authorization | Members can see and change only their own data and settings. Every query for member data is limited to the logged-in member, and an automated test for each member endpoint proves that one member cannot read or change another's data |
| Secrets | API keys and credentials are kept only on the server and never exposed to the browser or the code repository |
| Data protection | All traffic uses HTTPS. Personal data is deleted when the member deletes their account |
| Abuse prevention | Login attempts and analysis requests are rate-limited. After 5 wrong passwords in 15 minutes an account is locked for 15 minutes. Sign-up, log-in and password-reset requests are limited per address |
| Bots | Sign-up and password reset are protected by a CAPTCHA (for example Cloudflare Turnstile), and an account works only after its email is confirmed (section 3-1) |
| Launch | Sign-up needs an invite code until the owner opens registration to everyone |
| Backups | The live database can be restored to an earlier point in time (the hosting service's restore window), and a copy is exported every night and kept outside the hosting service for 30 days |
| Cost protection | Paid services stop or warn instead of billing without limit: the AI budget guard (daily and monthly caps), spend limits on every paid hosting plan, and usage alerts to the owner |
| Attacks on the site | The host's protection against floods of requests (DDoS) is on; under attack, the host's challenge mode is switched on until it stops |
| Review | A security review of the code and a checklist of these rows are completed before registration opens, and again before each feature that handles member data |
| Legal notice | Every screen states that KabuCheck provides information, not financial advice |

## 7. Release phases

The service is released in four phases. Each phase is usable on its own and builds on the previous one.

| Phase | Name | Contents |
| --- | --- | --- |
| 1 | Core analysis | Stock check, market overview, Nikkei screener, profit simulator, AI summary, three languages, desktop and mobile layouts |
| 2 | Accounts and personal features | Sign-up and login, My Page, watchlist, portfolio, alerts in the app checked after each close, investment rules, verdict history, custom weights and gate values |
| 3 | Advanced analysis | Email alerts, custom formulas, "priced in" detection, early-warning signals, advice on existing holdings (hold, add, reduce, exit), 10-year business durability check, performance tracking against TOPIX |
| 4 | Mobile app | Native iOS and Android apps with push notifications |

## 8. Out of scope

- Buying or selling shares, and any connection to a broker.
- Personalised financial advice. Verdicts describe data and do not instruct users to trade.
- Markets other than Japan and the US.
- Real-time intraday prices, alerts during market hours and trading signals.
- Paid plans and billing.

## 9. Related documents

This document defines what the service must do. The documents below define how, and are the basis for development.

| # | Document | Contents |
| --- | --- | --- |
| 02 | [Tech Stack](./02-tech-stack.md) | Technologies used and the reason for each |
| 03 | [Business Flow](./03-business-flow.md) | How users move from finding a stock to deciding, holding and reviewing |
| 04 | [Screen Transitions](./04-screen-transitions.md) | Screen list, transitions and wireframes |
| 05 | Design | Colours, typography, components and screen designs |
| 06 | Specification Rules List | Every rule: verdict gates, alerts, settings |
| 07 | Calculation Rules | Scores, weights, thresholds and formulas |
| 08 | ER Diagram | Entities and relationships |
| 09 | Table Definitions | Columns, types and keys for each table |
| 10 | Field List | Every field on every screen: type, limits, required |
| 11 | API Specification | Internal endpoints and external data sources |
| 12 | Error Handling List | Error cases, messages shown and system behaviour |

## 10. Open issues

Open issues and decisions are tracked in [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements) with the label `requirements`.

Decided (owner, 2026-12-25):

| Issue | Decision | Section |
| --- | --- | --- |
| [#9](https://github.com/yanocv/stock-verdict/issues/9) Login methods | Email and password, and Google | 3-1 |
| [#10](https://github.com/yanocv/stock-verdict/issues/10) Session length | 30 days after the last visit, no checkbox; log out on all devices; password again for sensitive changes | 3-1, 6 |
| [#11](https://github.com/yanocv/stock-verdict/issues/11) Custom formulas and ranges | Weights, and gates stricter than the default only, first (phase 2), then rule-style formulas (phase 3); no free-form expressions | 3-8 |
| [#13](https://github.com/yanocv/stock-verdict/issues/13) Member limits | 50 watchlist / 50 holdings / 50 alerts / 5 formulas | 3-11 |
| [#14](https://github.com/yanocv/stock-verdict/issues/14) Alert timing | Once after each close, on a schedule; no checks during market hours | 3-7 |
