# How the verdict works

| Item | Value |
| --- | --- |
| Updated | 2026-12-10 |
| Owner | Hayato Yano (PM) |
| Full detail | `docs/CALCULATIONS.md` (as built) and `docs/ENGINE_SPEC.md` (plans) in the repository |

::: warning Work in progress
This page explains the verdict engine at a basic level. The formulas, weights and thresholds are **first estimates** that are being tested against TOPIX ([decisions](./project/decisions.md)). They are still under consideration and **may change**. The exact current rules are in `CALCULATIONS.md`.
:::

## From ticker to verdict

1. **Collect the data:** price, financial statements, analyst estimates, news and market indices.
2. **Check the data:** ratios are calculated from the raw figures, and checked against official filings (EDINET for Japan, SEC EDGAR for the US). Suspicious figures raise a warning.
3. **Score six areas** from 0 to 10.
4. **Estimate a fair value** for the share, with a low, base and high case.
5. **Apply the gates** that decide BUY, WAIT or AVOID.
6. **Add the plan:** a buy-below price, an exit plan, a confidence level and the reasons.

## The six scores

Each area gets a score from 0 to 10. Together they make the overall score shown on the card.

| Area | Weight | Question it answers |
| --- | --- | --- |
| Valuation | 35% | Is the price below what the business is worth, and below its sector? |
| Financials | 20% | Is it a profitable business that turns profit into cash? |
| Health | 20% | Can it survive bad years? (debt, liquidity) |
| Technical | 12% | Is the price trend supportive? |
| Macro | 7% | Is the market environment favourable? |
| News | 6% | Is recent news positive or negative? |

**Quality** = the average of Financials and Health. It matters most in the gates below.

## The gates: how BUY, WAIT and AVOID are decided

The verdict is not decided by the average alone. It is decided by clear conditions, so every verdict can be explained.

| Verdict | Conditions |
| --- | --- |
| **AVOID** | The business is weak: quality below 3 |
| **BUY** | All of these: quality at least 5.5, valuation at least 8, a fair value can be estimated, and the possible gain is at least twice the possible loss (2:1) |
| **WAIT** | Everything else, for example a sound business at a full price |

**Extra safety checks that can stop a BUY:**

- **Suspicious data:** a figure that looks wrong, or a fair value more than twice the price.
- **Losses:** losses in 2 or more of the last 5 years (from official annual reports).
- **Market condition:** a weaker market asks for a bigger discount (5% more in a neutral market, 10% more in a falling one).
- **Uncertain fair value:** 5% more discount when the fair value rests on weaker data.

## Fair value

The fair value is an estimate of what one share is worth. The method depends on the type of company.

| Company type | Method |
| --- | --- |
| Most companies | Discounted cash flow: future free cash flow, with conservative growth, valued at today's money |
| Banks and insurers | Price-to-book against return on equity |
| Cyclical industries (chips, shipping, steel, oil and others) | Based on the lower of current earnings and the 3–5-year average, so a peak year doesn't look normal |

The card shows a **range** (low, base and high case) and a **buy-below price** at 75% of the fair value. No fair value is shown when it would be misleading: for example when profit doesn't come from the company's operations, or when the statements are in a different currency from the share price.

## Exit plan and confidence

- **Exit plan:** take profit on a quarter of the position at the fair value, then on half of the rest at 10% above it. The remainder follows a trailing stop. The default stop-loss is 20% below the purchase price, checked on weekly closing prices.
- **Confidence (20–100):** higher when the score is far from a threshold, lower for each missing input or data warning.

## Investor lenses

The same stock is also judged the way three well-known investors would. The lenses **explain** the verdict; they don't change it.

| Lens | Looks for |
| --- | --- |
| **Warren Buffett** | A high-quality business: high return on equity (15% in the US, 10% in Japan), low debt, strong margins, cash generation |
| **Benjamin Graham** | Cheap and safe: low price compared with the sector and with book value, net cash or a strong balance sheet, profit every year, dividends |
| **Peter Lynch** | Growth at a fair price: price/earnings no higher than the growth rate, low debt. He also sorts companies into slow growers, stalwarts, fast growers, cyclicals and turnarounds |

Each lens shows how many of its checks pass and its own buy-below price.

## Also shown, not yet part of the verdict

- **Japan six-gate check** for Tokyo stocks: valuation, growth-adjusted valuation, debt, return on equity, shareholder returns and revenue growth, each against its sector. A near miss shows "Investigate" instead of a rejection.
- **What moves this company:** outside factors that help or hurt the business (yen, interest rates, oil, China and others), so the reader knows which news to watch.
- **AI summary:** a plain-language summary of the numbers. It never changes a score.

## What's coming

| Feature | Status |
| --- | --- |
| **Quality / Value / Expectations split:** three separate scores instead of six blended ones, with stricter gates | Built, switched off until it is compared with the current model |
| **"Priced in" check:** whether good news is already in the price (the TDK and Mitsubishi Heavy lessons) | Partly built (reverse DCF check) |
| **Investor modes:** *Value Hunter* (today's default: buy below value, sell near fair value) and *Quality Compounder* (exceptional businesses at reasonable prices, held while the story holds) | Planned |
| **Short-term mode:** for shorter holding periods, weighting trend and momentum more | Under consideration. Intraday day trading is out of scope ([requirements](./01-requirements.md#_8-out-of-scope)) |
| **Your own settings:** members change weights and thresholds or add formulas, with a preview | Phase 2 ([requirements](./01-requirements.md#_3-8-custom-analysis-settings)) |
| **Advice on holdings:** keep, add, reduce or exit, based on the position you hold | Phase 3 |

::: info Disclaimer
KabuCheck provides information, not financial advice.
:::
