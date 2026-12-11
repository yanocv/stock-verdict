# Decisions

| Item | Value |
| --- | --- |
| Updated | 2026-12-10 |
| Owner | Hayato Yano (PM) |
| Full record | `docs/ENGINE_SPEC.md` in the repository |

The main product decisions, why they were made and what they changed. Each record is short; the full reasoning and numbers are in the engine specification.

| Date | Decision |
| --- | --- |
| 2026-10-25 | Business quality is checked before price |
| 2026-10-25 | Japan first, results in yen, NISA-aware |
| 2026-10-25 | Success is measured against TOPIX, with rules fixed in advance |
| 2026-10-25 | BUY needs a 2:1 reward-to-risk ratio and an exit plan |
| 2026-11-19 | Documentation first: coding paused until the design set is approved |
| 2026-11-19 | Every verdict is logged as a decision journal |
| 2026-11-23 | Verdicts are decided by gates, not by an average |
| 2026-12-03 | Ratios are calculated from raw figures and checked against official filings |
| 2026-12-03 | Suspicious data blocks a BUY |
| 2026-11-19 | Alerts describe the user's own rules, never instructions to trade |
| 2026-12-10 | The public demo runs without AI and is deployed from day one |

## Business quality is checked before price

- **Context:** a cheap-looking stock is often cheap for a reason. The first engine averaged six scores, so a weak business could still reach BUY on price alone.
- **Decision:** a quality gate. Failing it caps the verdict at WAIT; AVOID is kept for a genuinely weak business.
- **Consequence:** fewer BUYs, but each one passes a business check first. Expensive but sound companies show WAIT, not AVOID.

## Japan first, results in yen, NISA-aware

- **Context:** the first users invest from Japan, mostly in Japanese stocks, and many use NISA tax-free accounts.
- **Decision:** Japanese stocks get the most work first (official filings, TSE-specific checks); US results are shown in yen; each holding records whether it is in NISA or a taxable account.
- **Consequence:** US-specific features waited until Japan worked. Tax effects apply only to the taxable part.

## Success is measured against TOPIX, with rules fixed in advance

- **Context:** it is easy to make a model look good after the fact by changing the test.
- **Decision:** the target is a BUY basket that beats TOPIX total return by at least 2 points a year after costs over rolling 3-year windows, with a worst drop no deeper than TOPIX. Entry, stop-loss, costs and holding periods were fixed before any result was seen.
- **Consequence:** the monthly track record only gives a verdict after 12 finished cohorts and 30 BUYs. Until then, results are labelled preliminary.

## BUY needs a 2:1 reward-to-risk ratio and an exit plan

- **Context:** a buy decision without a planned exit tends to become a long hold of a losing position.
- **Decision:** BUY requires the expected gain to fair value to be at least twice the possible loss (to the bear-case value or a 20% stop-loss checked on weekly closes). Every verdict shows an exit plan: take profit in two steps, then a trailing stop on the rest.
- **Consequence:** users see where they would sell before they buy.

## Documentation first

- **Context:** features were being added faster than they were written down, and the rules lived only in code.
- **Decision:** coding paused on 2026-11-19 until the full design document set is written and approved. From then on, every rule change must update the documentation in the same change.
- **Consequence:** the requirements, business flow and this site exist; urgent verdict fixes continued as documented exceptions.

## Every verdict is logged as a decision journal

- **Context:** without a record, nobody can tell later whether a verdict was right, or why it changed.
- **Decision:** each verdict is saved with its date, price, scores and the engine settings that produced it. SQLite now; a hosted database when accounts arrive.
- **Consequence:** verdicts can be reviewed and the track record against TOPIX is possible.

## Verdicts are decided by gates, not by an average

- **Context:** with a weighted average, BUY verdicts were practically impossible, and a strong score in one area hid a failure in another.
- **Decision:** clear gates: AVOID for a weak business; BUY only with sufficient quality, a real discount to fair value, a fair value at all, and 2:1 reward to risk. Trend only adds a warning.
- **Consequence:** each verdict can be explained by which gate passed or failed. The thresholds are first estimates for the backtest to test.

## Ratios are calculated from raw figures and checked against official filings

- **Context:** an unofficial data source mixed up a capital expenditure figure (JAL, JR West) and later stopped sending revenue for every stock overnight.
- **Decision:** take only raw reported figures, calculate every ratio ourselves, and compare with official filings: EDINET annual reports for Japan, SEC EDGAR 10-K filings for the US. Official figures win when they differ by more than 1%.
- **Consequence:** fewer silent data errors; disagreements are shown instead of hidden.

## Suspicious data blocks a BUY

- **Context:** the biggest "bargains" in early scans were data errors (for example a 400% upside).
- **Decision:** a figure that looks wrong, or a fair value more than twice the price, shows a warning, lowers confidence and prevents BUY. A daily snapshot of the whole Nikkei 225 compares every verdict with the day before.
- **Consequence:** the app prefers saying "check this first" to giving a confident wrong answer.

## Alerts describe the user's own rules

- **Context:** in Japan, telling individuals when to buy or sell can count as investment advice under the Financial Instruments and Exchange Act.
- **Decision:** alerts state facts and the user's own rules ("your 10% trailing stop was reached"), never "sell now". Every screen says KabuCheck provides information, not financial advice.
- **Consequence:** the wording of every alert and message is checked against this rule.

## The public demo runs without AI and is deployed from day one

- **Context:** a public link lets anyone trigger paid AI calls, and the AI budget guard needs a database the host cannot keep.
- **Decision:** deploy to Vercel early, from the `dev` branch, with no API keys. Saved demo data follows, so the demo works even when the data source is slow.
- **Consequence:** the live app costs nothing to run and problems on real hosting are found early.
