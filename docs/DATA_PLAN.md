# Data plan: calculate it ourselves, check it against a second source

> Status: **proposal**, owner request 2026-12-03 ("the things we can calculate ourselves, we should … find another free API … compare each other. We want the math to be flawless"). Steps 1–2 built 2026-12-03 (as-built rules in [`CALCULATIONS.md`](CALCULATIONS.md) §2 and §2.1); step 6 warnings built the same day (§6.4a); steps 3–5 open. Plan row: [`ENGINE_SPEC.md`](ENGINE_SPEC.md) §10.3 step 5o.

## Why

Yahoo Finance is unofficial and has given us wrong numbers several times:

| Ticker | What Yahoo got wrong | Effect |
|---|---|---|
| JAL, JR West + 16 more (Dec 2026) | No capital expenditure; "free cash flow" = operating cash flow | JAL fair value ¥20,001 instead of ~¥3,983; false BUY |
| Tokio Marine (Sep 2026) | Trailing EPS not adjusted for a 15:1 split | Negative EPS shown |
| TDK (Nov 2026) | Free cash flow −¥34B vs +¥209B reported | Wrong cash-flow checks |
| Mitsubishi Materials, ORIX | 12-month EPS, growth and ROE inflated by a one-off gain | Growth +630%, ROE 22% vs 5.5% |
| All tickers (Dec 2026) | EPS rows missing from annual statements | Our EPS cross-check has nothing to compare with |
| DeNA | Sector "Industrials / Conglomerates" | Wrong sector P/E band |

**Principle:** take only *raw reported figures* from a data source (price, revenue, profit, equity, cash flows, share counts). Calculate every ratio ourselves with one documented formula. Where two sources report the same raw figure, compare them; when they disagree, say so instead of picking silently.

## 1. What we can calculate ourselves

Today, the "Today" column shows where the number comes from. "Yahoo ratio" means we take Yahoo's ready-made figure.

| Metric | Formula (ours) | Raw inputs needed | Today |
|---|---|---|---|
| **EPS** (earnings per share) | Net income attributable to owners of the parent ÷ average shares outstanding (excluding treasury shares). **12-month (TTM) EPS** = sum of the last 4 quarters' net income ÷ average shares | Net income per quarter, share count | Yahoo ratio; statement NI ÷ shares only when Yahoo contradicts it |
| **BPS** (book value per share) | Equity attributable to owners of the parent (excluding minority interests) ÷ shares outstanding at period end (excluding treasury shares) | Equity, share count | Calculated (Graham lens only) |
| **P/E** (PER, 株価収益率) | Price ÷ TTM EPS; none when EPS ≤ 0 | Price, EPS | Yahoo ratio |
| **P/B** (PBR, 株価純資産倍率). *P/B and PBR are the same ratio; PBR is the Japanese name* | Price ÷ BPS; none when BPS ≤ 0 | Price, BPS | Yahoo ratio |
| **P/S** | Market cap ÷ TTM revenue | Price, shares, revenue | Yahoo ratio |
| **Market cap** | Price × shares outstanding (excluding treasury shares) | Price, shares | Yahoo |
| **ROE** | TTM net income ÷ average equity (start and end of the period) | Net income, equity | Yahoo ratio; statements only after an EPS override |
| **ROA** | TTM net income ÷ average total assets | Net income, total assets | Not used |
| **Operating margin** | Operating income ÷ revenue (TTM) | Operating income, revenue | Yahoo ratio |
| **Net margin** | Net income ÷ revenue (TTM) | Net income, revenue | Yahoo ratio |
| **Free cash flow** | Operating cash flow − capital expenditure (purchase of property, plant and equipment, plus intangible assets such as software). **No figure when capital expenditure is missing** | Operating cash flow, capex | Yahoo statement field (wrong when capex is missing) |
| **Revenue / EPS growth** | Year-on-year change of annual figures; multi-year CAGR | Annual revenue, EPS | Yahoo ratio (one quarter vs a year ago) + our CAGR |
| **Dividend per share (full year)** | Interim + year-end dividends announced for the year. Cross-check: dividends paid (cash-flow statement) ÷ shares | Announced dividends; dividends paid, shares | Yahoo annual rate, cross-checked against the statement (since 2026-12-03, CALCULATIONS §2) |
| **Dividend yield** | Annual dividend per share ÷ price | Dividend per share, price | Yahoo ratio |
| **Payout ratio** | Dividend per share ÷ EPS | DPS, EPS | Yahoo ratio |
| **Debt / equity** | Interest-bearing debt ÷ equity attributable to owners | Debt, equity | Yahoo ratio |
| **Net debt** | Interest-bearing debt − cash and equivalents | Debt, cash | Calculated |
| **Current ratio** | Current assets ÷ current liabilities | Both from the balance sheet | Yahoo ratio |
| **Enterprise value** | Market cap + debt − cash + minority interests | All of the above | Not used |
| **Beta** | Covariance(stock, index) ÷ variance(index) on weekly returns over 2 years, against TOPIX for Japan, the S&P 500 for the US | 2 years of daily prices for the stock and index | Yahoo ratio (Inpex −0.1, Kioxia missing) |
| **52-week high / low, RSI, moving averages** | From daily closes | Daily prices | Already calculated |
| **PEG, DCF, fair value, scores** | CALCULATIONS §5–6 | — | Already ours |

**What we cannot calculate** and must take from a source: the share **price**, the **raw statement figures**, **share counts**, **analyst estimates**, **announced dividends** and the **sector classification**. **Owner decision (2026-12-03): these may be taken from the API as given, but always compared with a second source when one exists** (§3).

## 2. Free data sources

| Source | Who runs it | What it gives (free) | Limits | Fit |
|---|---|---|---|---|
| **Yahoo Finance** (now) | Yahoo, unofficial | Live price, 4 years of statements, analyst estimates, news | Unofficial, no guarantee, errors above | Keep for price and estimates |
| **EDINET API v2** | Financial Services Agency (official) | Full XBRL of annual and half-year securities reports: income statement, balance sheet, cash flow (incl. capex), share counts, treasury shares, dividends | Free API key (registration with email and phone); XBRL must be parsed; reports filed after the fiscal year, not quarterly | **Official source for Japan statements.** Owner already chose EDINET first (ENGINE_SPEC §10.5) |
| **J-Quants API, Free plan** | Japan Exchange Group (official) | `/fins/summary`: the 決算短信 summary for every quarter: revenue, operating profit, net profit, **EPS, BPS, ROE, equity, total assets, cash flows, dividends**, and the **company's own forecast** for this year and next (sales, profit, EPS, dividends), share counts. Listed-issue master with the **TSE 33 sector** | **12-week delay, 2 years of history**; 5 requests/min (60/min for `/fins/summary`); full statements (`/fins/details`) only on Premium | Cross-check of EPS/BPS; company forecasts as a second view next to analysts; official sector |
| **SEC EDGAR** (`companyfacts`) | US SEC (official) | All XBRL facts from 10-K and 10-Q for every US filer | No key; needs a User-Agent; ~10 requests/s | Official source for US statements |
| **Ministry of Finance JGB CSV** (now) | MoF (official) | JGB yields | — | Already used |
| Stooq | Private, free | Daily prices as CSV | Unofficial; to be tested for `.jp` codes | Second price source for cross-checks |
| FMP, Alpha Vantage, Finnhub, EODHD | Commercial | Small free tiers | Japan fundamentals mostly paid; limits not verified | Not recommended |

J-Quants' delay matters: the latest quarter is usually missing on the free plan, so it can confirm older figures but not replace a fresh source. EDINET has no delay but only annual and half-year reports (quarterly securities reports were abolished in 2024; Q1/Q3 results appear only in 決算短信).

## 3. How the comparison works

For each raw figure that two sources report for the same period:

1. Same period and same unit first (fiscal year end, consolidated, yen; per-share figures adjusted for splits).
2. **Agree** when within **1%** (rounding, restated figures). The official source's value is used.
3. **Disagree**: the official source (EDINET, J-Quants, EDGAR) wins over Yahoo; the figure is marked in the analysis (`dataWarnings`), confidence drops, and the screener shows a warning on the row. Never averaged, never silently replaced.
4. **One source only**: used, and the analysis records which source.
5. **Our formula vs the company's own figure**: the company reports EPS, BPS and ROE in its 決算短信. Our calculated EPS and BPS must match them within 1% for the same period. This is the check that our *maths* is right, not only the data.

## 4. Making the maths provably right

- **One function per formula**, in `src/lib/formulas/`, each with the formula in its comment and in CALCULATIONS.
- **Hand-checked tests** (built 2026-12-04 for Toyota and Haseko, CALCULATIONS §2.2): for 5 to 10 real companies (e.g. Toyota, Kubota, JAL, MUFG, Takeda), take the figures from the company's published 決算短信 / securities report and assert that our EPS, BPS, P/B, ROE and FCF match the company's printed figures.
- **Nightly data check** (screener run): a list of every disagreement across the Nikkei 225, so new Yahoo errors are seen before they turn into a verdict.

## 5. Proposed order

| Step | What | Needs |
|---|---|---|
| 1 | Capital-expenditure fix: no FCF when capex is missing (JAL, JR West and 16 more) | **Done** 2026-12-03 |
| 2 | Calculate all ratios in §1 ourselves from the statements we already fetch; keep Yahoo's ratios only for comparison | **Done** 2026-12-03 (not yet: ROA, enterprise value, market cap check) |
| 3 | EDINET for Japanese statements (official), compared with Yahoo's | **Check built** 2026-12-10 (`npm run edinet-check`, CALCULATIONS §2.3), first full run the same day. **Used by the verdict since 2026-12-10** (CALCULATIONS §2.3.1): net income, equity and operating cash flow from the filing replace Yahoo's when more than 1% apart; shown on the card, no confidence penalty and no BUY block (a data warning blocks a BUY, which would punish a stock for Yahoo's error after it is fixed) |
| 4 | J-Quants Free: company forecasts, TSE 33 sector, 決算短信 EPS/BPS check | Owner registers (free) |
| 5 | SEC EDGAR for US statements | **Done** 2026-12-10 (CALCULATIONS §2.4): 10-K figures from SEC company facts, fetched by the stock page and cached 7 days; same corrections, five-year record and cyclical average as EDINET; `npm run sec-check` on 30 large companies |
| 6 | Data warnings in the UI and the screener, nightly disagreement list | Warnings **done** 2026-12-03 (block a BUY; CALCULATIONS §6.4a, ENGINE_SPEC 5u). Disagreement list: `npm run snapshot` records every disagreement (CALCULATIONS §10); scheduling it nightly still open |

Sources: [J-Quants plans and data periods](https://jpx-jquants.com/en/spec/data-spec), [J-Quants rate limits](https://jpx-jquants.com/en/spec/rate-limits.md), [J-Quants fins/summary fields](https://jpx-jquants.com/en/spec/fin-summary), [EDINET API (FSA)](https://disclosure2dl.edinet-fsa.go.jp/guide/static/disclosure/WZEK0090_001.html).
