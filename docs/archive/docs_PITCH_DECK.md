# KabuCheck: pitch document

> **Refreshed 2026-12-25** against the numbered docs and the code. Product facts: [01 Requirements](../01-requirements.md); every rule as built: [CALCULATIONS](../CALCULATIONS.md). Sections marked *to complete* or *to check* need the owner's figures before this is shown to anyone.

> *One ticker in, one explained verdict out. Built for long-term investors in the US and Japan.*

---

## The problem

Individual investors who buy good companies and hold them for one to two years face three gaps:

- **No consistent method.** A stock looks cheap on one site and expensive on another, and the reasons are rarely shown.
- **Cheap is often cheap for a reason.** Price ratios alone can't tell a bargain from a business in decline.
- **Japan is poorly served.** Most tools are built for US stocks; Japanese filings (EDINET), sector norms and the yen are an afterthought.

Professionals have analysts, terminals and models. Individual investors have quote pages.

---

## What KabuCheck does

You type a ticker (`AAPL`, `7203`). KabuCheck returns **BUY, WAIT or AVOID**, with:

- a score and a confidence level;
- an estimated fair value with a bear and a bull case, and a **Buy Below** price;
- exit levels taken from the user's own rules (two take-profit steps, then a trailing stop);
- every reason for and against, in plain language, in English, Japanese or Portuguese.

The verdict describes the data; it never tells anyone to trade (Japan FIEA). Alerts are phrased as the user's own rules: "your 10% trailing stop was hit", never "sell now".

---

## How a verdict is made

```
1. Data          prices, statements, analyst estimates, news, market mood
                 (Yahoo), checked against official filings (EDINET, SEC 10-K)
2. Own ratios    every ratio recalculated from raw figures; Yahoo's figure
                 shown only where it disagrees
3. Fair value    cash-flow DCF with conservative growth; P/B–ROE for banks;
                 cyclical companies on average, not peak, earnings
4. Gates         a weak business is AVOID; a BUY needs a sound business,
                 a large enough discount, a fair value, 2 : 1 upside vs
                 downside, no losses in 2 of the last 5 years, clean data
5. Explanation   the checks it passed and failed, and an AI summary
                 written from the numbers (the AI never sets the verdict)
```

**Cheapness alone never gives a BUY.** The gates come from Graham (margin of safety, conservative value) and Housel (survival first, judge decisions not outcomes).

---

## The stock check: what the user sees

```
┌──────────────────────────────────────────────────────────────┐
│  Canon (7751.T)                                    BUY       │
│  Score out of 10 · Confidence                                │
├──────────────────────────────────────────────────────────────┤
│  Price  ·  Buy Below  ·  Fair value (bear – bull)            │
│  Exit plan: 25% at fair value · half of the rest at          │
│  fair value + 10% · the rest rides your trailing stop        │
│  Your size: shares so one stop costs 1% of your portfolio    │
├──────────────────────────────────────────────────────────────┤
│  Why: the seven BUY checks, each with its number             │
│  Five-year record from the annual report                     │
│  What moves this company (yen, rates, demand)                │
│  Value measures: FCF yield, EV / operating profit, usual P/E │
└──────────────────────────────────────────────────────────────┘
```

*Illustrative layout; the live numbers come from the stock check.*

---

## What makes it different

| | KabuCheck | Typical quote site |
|---|---|---|
| A verdict with every reason shown | Yes | No |
| Fair value with a bear and a bull case | Yes | Rarely |
| Ratios recalculated and cross-checked with official filings | Yes (EDINET, SEC) | No |
| Japan built in: sector norms, the TSE's P/B push, the yen's effect measured per stock | Yes | Partial |
| Exit levels from the user's own rules | Yes | No |
| A public track record against TOPIX with rules fixed in advance | Yes | No |
| English, Japanese, Portuguese | Yes | Usually one language |

---

## Built so far

**Stock check and screener**
- Full analysis for US and Tokyo stocks; the screener runs the same analysis over the whole Nikkei 225.
- Every ratio calculated by KabuCheck; official Japanese annual reports (EDINET) and US 10-Ks (SEC) correct Yahoo's figures when they differ by more than 1%.
- Five-year durability record, cyclical-earnings handling, data warnings that block a BUY until a figure is checked.
- AI research on known events (Claude, with web search and only events whose source was retrieved), applied to fair value by fixed rules.

**Portfolio** (local for now, members later)
- Holdings with NISA or taxable accounts, a daily check after each close against the user's stop-loss, take-profit and trailing-stop rules.
- Risk: loss if every stop is hit, stock and sector weights against the user's limits, position size from a 1% risk rule, volatility, worst drop, holdings that move together, each position against TOPIX or the S&P 500.
- Trade simulator in yen: NISA vs taxable (20.315%), US withholding tax, break-even after fees.

**Proof**
- **TOPIX track record:** each month's BUYs logged as a cohort and judged after 6 and 12 months against TOPIX, by rules fixed before the first cohort (−15% stop, 0.1% cost per side). No verdict on the method before 12 cohorts and 30 BUYs.
- Price-only backtest over six years of the Nikkei 225; a verdict log that keeps every decision with the exact rules that made it.
- 872 automated tests, end-to-end tests on every main screen, a snapshot of the whole Nikkei 225 before and after every rule change.

**Next**
- A Quality / Value / Expectations split with stricter gates (built, switched off until the comparison is reviewed).
- Accounts (sign-up, members' area), then alerts by email.
- Margin-risk layer: a market-wide warning when leveraged retail debt builds up (planned after the KOSPI episode of June 2026).

**Not planned:** a portfolio builder that picks holdings for the user (advice under FIEA), intraday trading signals.

---

## Who it is for

Individual investors in Japan and the US who buy quality businesses below their worth and hold for 6–24 months (growth at a reasonable price).

**Why Japan:** the Tokyo Stock Exchange has asked companies trading under book value to explain how they will raise it (March 2023), which has made Japanese value stocks an active story; the Nikkei passed its 1989 high in 2024. Japanese filings and sector norms need tools built for them.

**Why three languages:** Japanese for the home market, English as the default, Portuguese for Brazil's growing base of individual investors and the Japanese-Brazilian community.

**Market size:** *to check.* Earlier drafts quoted brokerage accounts in Japan, US stock ownership and the size of the investing-app market without sources; replace them with sourced figures (for example JPX's annual shareholder survey and the Federal Reserve's Survey of Consumer Finances) before use.

---

## Business model

*To complete: not decided.* The requirements make stock analysis open to everyone and give members a personal workspace (portfolio, rules, alerts, verdict history, custom weights). A free tier for the stock check and a paid members' tier is the obvious shape; prices and limits are the owner's decision.

---

## Team

*To complete.*

---

## Why now

1. **AI can explain numbers in plain language** at consumer quality, while the verdict itself stays rule-based and auditable.
2. **Japan is being re-rated:** the TSE's push on capital efficiency and shareholder returns is drawing investors back.
3. **Official data is open:** EDINET and SEC EDGAR give free, machine-readable filings, so a small team can check every figure against the source.

---

## What we're looking for

*To complete.*

---

## Contact

*To complete.*
