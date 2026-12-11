# Requirements Definition

| Item | Value |
| --- | --- |
| Document | 01 Requirements Definition |
| Version | 1.0 |
| Updated | 2026-12-10 |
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

Requirements are grouped by feature area. Each has an ID for reference in design documents and tickets, and the release phase it belongs to (section 7).

### 3-1. Account

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-ACC-01 | Users can sign up with email and password, or with a Google account | Not logged in | 2 |
| F-ACC-02 | Users verify their email address before first login | Not logged in | 2 |
| F-ACC-03 | Users can log in and log out | All | 2 |
| F-ACC-04 | Users can reset a forgotten password by email | Not logged in | 2 |
| F-ACC-05 | Members can change their profile, email, password and language | Member | 2 |
| F-ACC-06 | Members can delete their account and all their data | Member | 2 |

### 3-2. My Page

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-MYP-01 | After login, members land on My Page | Member | 2 |
| F-MYP-02 | My Page shows a portfolio summary: total value, profit/loss and the verdict of each holding | Member | 2 |
| F-MYP-03 | My Page lists watchlist stocks whose verdict changed since the last visit | Member | 2 |
| F-MYP-04 | My Page shows alerts that were triggered and upcoming earnings dates for followed stocks | Member | 2 |
| F-MYP-05 | My Page shows recently checked stocks | Member | 2 |

### 3-3. Stock check

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-CHK-01 | Users can search by ticker or company name, with suggestions while typing | All | 1 |
| F-CHK-02 | The system shows a verdict (BUY, WAIT or AVOID), a score from 0 to 10 and a confidence level | All | 1 |
| F-CHK-03 | The system shows the reasons for the verdict in plain language, positive and negative | All | 1 |
| F-CHK-04 | The system shows an estimated fair value, a suggested buy price and exit levels | All | 1 |
| F-CHK-05 | The system shows how three investor styles (Buffett, Graham, Lynch) judge the stock | All | 1 |
| F-CHK-06 | The system shows the price chart, financial statements, news and upcoming events | All | 1 |
| F-CHK-07 | The system explains how each score is calculated | All | 1 |
| F-CHK-08 | The system shows an AI-written summary in the user's language | All | 1 |
| F-CHK-09 | The system warns when data is missing, confidence is low or the price is falling sharply | All | 1 |
| F-CHK-10 | Members see warnings when a stock breaks one of their investment rules | Member | 2 |

### 3-4. Market overview

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-MKT-01 | The system shows major indices (Nikkei 225, TOPIX, S&P 500, Nasdaq), volatility and USD/JPY | All | 1 |
| F-MKT-02 | The system shows the market condition (favourable, neutral, unfavourable) and how it affects verdicts | All | 1 |

### 3-5. Screener

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-SCR-01 | Users can scan a list of liquid Nikkei 225 stocks and see results ranked with BUY first | All | 1 |
| F-SCR-02 | Members can scan their own watchlist | Member | 2 |
| F-SCR-03 | Members can edit the stock list their screener uses | Member | 2 |

### 3-6. Watchlist and portfolio

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-WAT-01 | Members can add and remove stocks on a watchlist and see each stock's current verdict | Member | 2 |
| F-POR-01 | Members can record holdings (buy price, shares, buy date) and edit or delete them | Member | 2 |
| F-POR-02 | The system shows profit/loss and the current verdict for each holding | Member | 2 |

### 3-7. Alerts

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-ALT-01 | Members can set alerts on price (above or below a level), verdict change and earnings date | Member | 2 |
| F-ALT-02 | Members can see, edit and delete all their alerts in one place | Member | 2 |
| F-ALT-03 | Triggered alerts are shown in the app | Member | 2 |
| F-ALT-04 | Triggered alerts are also sent by email | Member | 3 |

### 3-8. Custom analysis settings

Each member can tune how KabuCheck judges stocks. People who are not logged in, and new members, use the default settings defined in the Specification Rules List.

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-SET-01 | Members can change the weight of each score dimension (valuation, financials, health, technical, macro, news) | Member | 2 |
| F-SET-02 | Members can change the verdict thresholds and gate values, for example the BUY score or the minimum margin of safety | Member | 2 |
| F-SET-03 | Members can add their own formulas from the available metrics and include them in the score | Member | 2 |
| F-SET-04 | Members can preview how a change affects the verdict of a chosen stock before saving | Member | 2 |
| F-SET-05 | Members can reset any setting, or all settings, to the default | Member | 2 |
| F-SET-06 | Each verdict shows which settings differ from the default | Member | 2 |

### 3-9. Investment rules and history

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-RUL-01 | Members can set their own rules, for example a maximum position size or a minimum margin of safety | Member | 2 |
| F-HIS-01 | The system keeps each member's past verdicts with date, price and the settings used, so decisions can be reviewed later | Member | 2 |

### 3-10. Tools, transparency and legal

| ID | Requirement | Role | Phase |
| --- | --- | --- | --- |
| F-SIM-01 | Users can simulate a trade in yen: shares, buy and sale price, dividends, fees, NISA or taxable account, and for US stocks the exchange rate; the result shows tax and the break-even price | All | 1 |
| F-TRK-01 | Anyone can see how past BUY verdicts performed against TOPIX, judged by rules fixed in advance | All | 3 |
| F-LEG-01 | Users can read the terms of use and the privacy policy, and must accept them when signing up | All | 2 |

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
| Authentication | Passwords are stored hashed. Google login uses OAuth. Sessions expire after a period of inactivity |
| Authorization | Members can see and change only their own data and settings |
| Secrets | API keys and credentials are kept only on the server and never exposed to the browser or the code repository |
| Data protection | All traffic uses HTTPS. Personal data is deleted when the member deletes their account |
| Abuse prevention | Login attempts and analysis requests are rate-limited |
| Legal notice | Every screen states that KabuCheck provides information, not financial advice |

## 7. Release phases

The service is released in four phases. Each phase is usable on its own and builds on the previous one.

| Phase | Name | Contents |
| --- | --- | --- |
| 1 | Core analysis | Stock check, market overview, Nikkei screener, profit simulator, AI summary, three languages, desktop and mobile layouts |
| 2 | Accounts and personal features | Sign-up and login, My Page, watchlist, portfolio, alerts in the app, investment rules, verdict history, custom analysis settings |
| 3 | Advanced analysis | Email alerts, "priced in" detection, early-warning signals, advice on existing holdings (hold, add, reduce, exit), 10-year business durability check, performance tracking against TOPIX |
| 4 | Mobile app | Native iOS and Android apps with push notifications |

## 8. Out of scope

- Buying or selling shares, and any connection to a broker.
- Personalised financial advice. Verdicts describe data and do not instruct users to trade.
- Markets other than Japan and the US.
- Real-time intraday prices and trading signals.
- Paid plans and billing.

## 9. Related documents

This document defines what the service must do. The documents below define how, and are the basis for development.

| # | Document | Contents |
| --- | --- | --- |
| 02 | [Tech Stack](./02-tech-stack.md) | Technologies used and the reason for each |
| 03 | [Business Flow](./03-business-flow.md) | How users move from finding a stock to deciding, holding and reviewing |
| 04 | [Screen Transitions](./04-screen-transitions.md) | Screen list, transitions and wireframes |
| 05 | Design | Colours, typography, components and screen designs |
| 06 | Specification Rules List | Every rule with an ID: verdict gates, alerts, settings |
| 07 | Calculation Rules | Scores, weights, thresholds and formulas, with the same rule IDs |
| 08 | ER Diagram | Entities and relationships |
| 09 | Table Definitions | Columns, types and keys for each table |
| 10 | Field List | Every field on every screen: type, limits, required |
| 11 | API Specification | Internal endpoints and external data sources |
| 12 | Error Handling List | Error cases, messages shown and system behaviour |

## 10. Open issues

Open issues and decisions are tracked in [GitHub Issues](https://github.com/yanocv/stock-verdict/issues?q=label%3Arequirements) with the label `requirements`.
