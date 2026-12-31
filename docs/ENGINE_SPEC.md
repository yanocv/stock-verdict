# KabuCheck Verdict Engine — Spec (DRAFT, awaiting owner approval)

> Status: **draft v0.3, 2026-10-25.** Owner decisions recorded in §8; one question still open. §9 adds a factor review and the model v1 proposal (awaiting approval). Nothing here is built yet except what §1 describes as current.
> Once approved, this file and `src/lib/scoring/params.ts` become the single source of truth for weights and thresholds. Older parameter sections in `docs_MASTER_PARAMETERS.md` and `docs_INVESTMENT_PHILOSOPHY.md` will point here.

Every number in this document is a first guess (`assumed`) until the backtest harness validates it. The goal of this draft is to get the **structure** right, not the numbers.

---

## 1. Current engine (as built on `dev`)

`generateVerdict` in `src/lib/scoring/verdictEngine.ts` computes six 0–10 sub-scores, each starting at 5 and moved by fixed step adjustments, then takes a weighted average:

| Dimension | Weight | Inputs |
|---|---|---|
| Valuation | 35% | P/E, P/S, PEG vs sector benchmark; DCF margin of safety |
| Financials | 20% | ROE, net margin, operating margin, FCF sign |
| Health | 20% | Current ratio, D/E vs sector |
| Technical | 12% | RSI, price vs SMA50/200, 52-week position (fallback: beta + growth proxy) |
| Macro | 7% | `scoreMacro` |
| News | 6% | `scoreNews` (screener: fixed 5) |

`overall > 7` → BUY, `4–7` → WAIT, `< 4` → AVOID. Confidence = distance from the nearest threshold.

**What the current structure can't do:**

1. **Compensation.** A weak business can reach BUY on price alone. Example: valuation 10, financials 3, health 4, everything else 5 → 0.35·10 + 0.2·3 + 0.2·4 + 0.25·5 = **6.15**, close to BUY. With strong technicals (10) and good macro/news (8) it reaches **7.14 = BUY**. That contradicts "quality first, then price".
2. **Signals that don't change the verdict:**
   - The macro regime's required extra margin of safety (`macroRegime.ts`: +5% neutral, +10% risk-off) is displayed but never applied.
   - The Japan 6-gate filter's `REJECT` (hard fail) is displayed next to the verdict but doesn't change it. A stock can show BUY and REJECT on the same page.
   - Margin risk (MASTER_PARAMETERS Module 6) is specified as a BUY suppressor but not built.
3. **No modes or markets in the engine.** Value Hunter / Quality Compounder and US / Japan use the same weights. Japan differences live only in the separate filter.
4. **No stability.** A score moving 6.95 → 7.05 flips WAIT → BUY.
5. **No explanation of caps.** There is nothing like "would be BUY, held at WAIT because…", because nothing caps.

(Fixed on 2026-10-25: the stock route computed RSI/SMA and the advanced DCF *after* calling the engine, so the full page used the technical proxy and ignored DCF margin of safety. Both are now passed in.)

---

## 2. Proposed layers

```
 Market layer        regime · event risk · margin risk          → caps + required margin of safety
      │
 Stock layer         Quality score   Value score   Expectations score   (separate, not averaged together)
      │
 Verdict layer       gates in fixed order (§3) → BUY / WAIT / AVOID + list of applied caps
      │
 Position layer      (holdings with cost basis) HOLD / ADD / REDUCE / EXIT + exit plan
      │
 Portfolio layer     size per position · theme/sector caps · regime multiplier
```

### 2.1 Market layer (one result, shared by every stock in a session)
| Output | From | Effect |
|---|---|---|
| `regime`: risk-on / neutral / risk-off | existing `determineMacroRegime` (+ later: oil, 2Y/10Y, inflation nowcast, USD/JPY) | raises required margin of safety |
| `marginRisk` 0–10 | Module 6 (JPX/FINRA margin data — not yet sourced) | caps verdicts |
| `eventRisk` list | economic + earnings calendar, next 10 sessions | caps ADD; warns on holdings |

Macro **stops being an averaged dimension** (today's 7%). It acts only through these outputs.

### 2.2 Stock layer — three scores, each 0–10
| Score | Built from (today's code) | Added later |
|---|---|---|
| **Quality** | current Financials + Health sub-scores; Buffett lens | ROE consistency (5y), Japan gates 3–6 |
| **Value** | current Valuation sub-score incl. DCF margin of safety; Graham/Lynch fair values | valuation vs own 5-year P/E range |
| **Expectations** (momentum & priced-in) | current Technical sub-score; news score | priced-in detector, overheating signals, analyst target gap, estimate revisions |

High Expectations means *the price already assumes good news* (risky for new buying), not "bullish". This is the main change in meaning from today's Technical score, where overbought is just a small deduction.

### 2.3 Verdict layer — see §3.

### 2.4 Position layer (new; needs holdings with cost basis)
HOLD / ADD / REDUCE / EXIT, plus the exit plan: take 25% at fair value, half of the rest at fair value + 10%, and the remainder rides the user's trailing stop (owner decision §10.4.2, replacing the old third tranche at +20%); stop-loss, thesis-break triggers, review date. A high Expectations score brings the first tranche forward. Wording is always about the user's own rules ("your 10% trailing stop was hit"), never "sell now".

### 2.5 Portfolio layer (new)
Position size from fixed risk per trade (1–2% of portfolio to the stop), rounded down to 100-share lots for Japan; theme cap ~30%; regime multiplier on size.

---

## 3. Verdict gates — fixed order

Each step can only **lower** the verdict proposed by the step before. Every applied step adds a plain-language reason to `verdict.caps[]` so the UI can show "BUY → WAIT because …".

| # | Gate | Rule (first guess) | Result if triggered |
|---|---|---|---|
| 0 | Data sufficiency | Missing FCF, or ≥ 3 of {P/E, ROE, D/E, current ratio, revenue growth} | Confidence capped at 50%; verdict at most WAIT ("not enough data") |
| 1 | Hard disqualifiers | Japan hard fail on gate 3 (D/E), or on gate 4 (ROE < 3%) confirmed by the five-year median ROE; or FCF < 0 **and** D/E above sector "high" (narrowed 2026-12-10, step 7) | **AVOID** |
| 1b | Japan hard fails that don't prove a weak business | Japan hard fail on gate 1 (P/E > 2× sector ceiling), 2 (PEG > 3), 4 (ROE, not confirmed over 5 years), 5 (shareholder return) or 6 (revenue growth) | At most **WAIT** |
| 2 | Quality gate | Quality < `quality.min` (mode-specific; higher floor in Mode 2) | At most **WAIT** (both modes) |
| 3 | Value decision | BUY needs Value ≥ `value.buyMin` **and** margin of safety ≥ `mos.base + regime bonus` | Otherwise WAIT; Value < `value.avoidMax` → AVOID |
| 4 | Market caps | marginRisk < 3 → at most WAIT; < 2 → AVOID. Risk-off → mode 1 BUY needs Quality ≥ `quality.strong` | Cap |
| 5 | Expectations caps | Expectations ≥ `expectations.cap` (priced-in / overheating) | At most **WAIT** ("good business, price already assumes it") |
| 6 | Reward-to-risk | (base value − price) ÷ (price − downside) < 2, where downside = the bear-case value (§10.2 P12), or the stop if the bear value is above the price (owner decision §10.4.3) | At most **WAIT** |
| 7 | Stability | ~~Hysteresis (§5)~~ replaced 2026-12-10: verdict judged on the last finished close (§5, CALCULATIONS §1.1) | Same verdict all day |

The mode decides how Quality and Value combine at step 3:
- **Value Hunter (default):** passes step 2 at a moderate quality floor, then decides on Value.
- **Quality Compounder:** high quality floor at step 2; step 3 uses Value only as a sanity floor (not "cheap", just "not absurd").

The screen shows one blended "overall" 0–10 number with Quality / Value / Expectations beneath it. The blended number is **output, not the decision**: `overall = w_q·Quality + w_v·Value + w_e·(10 − Expectations)`, with mode weights.

---

## 4. Parameter sets: mode × market

Four sets: `valueHunter.us`, `valueHunter.jp`, `qualityCompounder.us`, `qualityCompounder.jp`. Each set holds the same keys, so the code never branches on mode or market; it just picks a set.

Japan differs mainly in: lower ROE floor (sector-aware via existing `TOPIX_SECTOR_THRESHOLDS`), net cash credit in health, 100-share lots in sizing, TOPIX alongside the Nikkei for regime.

---

## 5. Verdict stability (hysteresis)

> **Owner decision 2026-12-10: last close instead of the band.** The verdict is judged on the last finished close (CALCULATIONS §1.1), so it is the same all day and reproducible, with no state to keep. Why not the band: it makes today's verdict depend on what was published before (path-dependent, harder to backtest and explain), and the ±0.3 width was a guess. The trigger: two screener runs minutes apart gave 2 vs 4 BUYs because prices moved during the session. A stock near a threshold can still flip from one close to the next; revisit the band if the track record shows that happening often. **Market inputs too (2026-12-10, "do a lot, your pick")**: VIX, yields, USD/JPY, oil and gold are taken at the last New York close (CALCULATIONS §1.1 item 6), after the same day's snapshots showed ANA, Toyota and Fujikura flip BUY → WAIT between 14:00 and 19:00 JST on live macro moves alone. The text below is kept as the earlier proposal.

- Band of ±0.3 around each threshold on the deciding score (step 3).
- To go WAIT → BUY: score must reach `buyMin + 0.3`. To go BUY → WAIT: drop below `buyMin − 0.3`.
- Caps from steps 0, 1, 4 and 5 apply immediately (risk shouldn't wait for a band).
- **Dependency:** needs the last published verdict per ticker, which means a verdict log. That log is also the data for the track record and backtest, so it's worth building early.

---

## 6. Parameter table (seeded with current values)

Status: `current` = in code today · `assumed` = proposed, not built · `validated` = backed by backtest (none yet).

| Name | US | JP | Status | Source / rationale | Where today |
|---|---|---|---|---|---|
| `rulesVersion` | 2026-12-31b | 2026-12-31b | current | date of the last rule change made in code; part of the engine version (§10.5, CALCULATIONS §8) | `params.ts` |
| `weights.valuation` | 0.35 | 0.35 | current | GARP mode 1 priority | `params.ts` |
| `weights.financials` | 0.20 | 0.20 | current | | `params.ts` |
| `weights.health` | 0.20 | 0.20 | current | | `params.ts` |
| `weights.technical` | 0.12 | 0.12 | current | | `params.ts` |
| `weights.macro` | 0.07 | 0.07 | current → removed | becomes market layer | `params.ts` |
| `weights.news` | 0.06 | 0.06 | current → Expectations | | `params.ts` |
| `verdict.buyMin` | 7.0 | 7.0 | current | | `params.ts` |
| `verdict.avoidMax` | 4.0 | 4.0 | current | | `params.ts` |
| `verdict.hysteresis` | 0.3 | 0.3 | assumed | handoff §4 | not built: last close chosen instead (§5, 2026-12-10) |
| `mos.steps` | +4 / +2.5 / +1 at 40/25/10% below; −1 / −3 at 10/30% above | same | current | | `params.ts` |
| `mos.base` (BUY minimum) | 20% | 20% | assumed | INVESTMENT_PHILOSOPHY mode 1 | — |
| `mos.regimeBonus` | 0 / +5 / +10% | same | current (not applied) | risk-on / neutral / risk-off | `macroRegime.ts` |
| `suggestedBuy.factor` | 0.75 × fair value | same | current | | `params.ts` |
| `dcf.riskFree` | live US 10Y, fallback 4.5% | live JGB 10Y, else the last saved day (5ag), else 2.9% | current | owner decision 2026-10-25; the saved day 2026-12-31 | `params.ts`, `macroService.ts` |
| `dcf.equityRiskPremium` | 5.5% | 5.5% | current | | `params.ts` |
| `dcf.terminalGrowth` | 3% | **to review** | current | | `params.ts` |
| `dcf.growthClamp` | −5% … +15%, fading to terminal by year 10 | same | current | median of FCF CAGR, revenue CAGR, EPS growth | `params.ts` |
| `quality.min` (mode 1) | 4.5 | 4.0 | assumed | | — |
| `quality.min` (mode 2) | 7.0 | 6.5 | assumed | | — |
| `quality.strong` | 7.0 | 6.5 | current (split model, one value 7.0 for both markets: `split.riskOffQualityMin`, 2026-12-25) | risk-off BUY requirement | `params.ts` |
| `value.buyMin` | 7.0 | 7.0 | assumed | | — |
| `expectations.cap` | 8.0 | 8.0 | assumed | priced-in detector | — |
| `overheat.rsi` | 85 | 85 | assumed | TDK peak RSI 93.5 | — |
| `overheat.aboveSma50` | 10% | 10% | assumed | TDK +10% at peak | — |
| `overheat.runup` | 20% in 6 sessions | same | assumed | TDK +24% in 6 | — |
| `overheat.volume` | 2× 20-day avg | same | assumed | TDK ~2–3× | — |
| `rewardRisk.min` | 2.0 | 2.0 | assumed | handoff §9 | — |
| `stop.default` | 20% below cost, weekly closes | same | backtest (CALCULATIONS §13.1) | owner 2026-12-10 | was 15% daily |
| `stop.trailing` | 10% from peak | same | assumed | TDK example | — |
| `marginRisk.capWait` | < 3 | < 3 | assumed | Module 6 | — |
| `marginRisk.capAvoid` | < 2 | < 2 | assumed | Module 6 | — |
| `sizing.riskPerTrade` | 1–2% | same | assumed | | — |
| `sizing.lot` | 1 | 100 | assumed | TSE unit | — |
| `portfolio.themeCap` | 30% | 30% | assumed | | — |
| `durability.maxLossYears` | — | 2 of 5 years | assumed (Claude's pick, 2026-12-10) | annual report 5-year table | at most WAIT (CALCULATIONS §2.3.2) |
| `durability.minYears` | — | 4 | assumed | | fewer years: not judged |
| `split.enabled` | — | false | owner to decide after `split-comparison.md` | | Quality / Value / Expectations split + gates 0, 1, 1b (CALCULATIONS §6.8) |
| `split.weights` | — | Q 0.4 · V 0.4 · E 0.2 | assumed (Claude's pick, 2026-12-10) | | display overall = w·Q + w·V + w·(10 − E) |
| `split.dataMaxMissing` / `dataConfidenceCap` | — | 3 / 50 | assumed (§3 first guess) | | gate 0 |
| `split.lowRoeMedian` | — | 3% (0.03) | assumed (Claude's pick, owner approved 2026-12-10) | annual reports, 5-year median ROE | Japan ROE hard fail → AVOID only below this |
| `split.expectations.*` | — | gap ±3 / ±6 pt; RSI ±1.5; 52-wk >90 / <20 ±1; vs SMA200 > +30% +1.5, < −20% −1 | assumed (Claude's pick, 2026-12-10) | | Expectations score |
| Japan sector gates | — | per sector | current | `TOPIX_SECTOR_THRESHOLDS` | `japanFilter.ts` |
| Industry benchmarks | per sector | per sector | current | | `benchmarks/industries.ts` |

---

## 7. Build order once approved

1. ~~`params.ts` with today's values only~~ — done 2026-10-25 (weights, thresholds, MoS steps, confidence, DCF defaults; per-metric steps still inline).
2. Verdict log (ticker, date, inputs, scores, verdict) — needed by hysteresis and the backtest.
3. Backtest harness + fixtures: TDK Oct 2026 peak, MHI/KHI 2026 decline, Nikkei Oct 2026 drop.
4. Split into Quality / Value / Expectations and add gates 0–3 behind a flag; compare old vs new verdicts on the fixture set and on the Nikkei universe before switching.
5. Gates 4–7, then position and portfolio layers.

---

## 8. Owner decisions (2026-10-25)

1. **Quality gate:** failing it caps at **WAIT in both modes**. Quality Compounder uses a higher floor, not a harsher result.
2. **Japan REJECT:** split by gate. Business-quality hard fails (D/E, ROE, shareholder return, revenue growth) → **AVOID**. Valuation hard fails (P/E, PEG) → cap at **WAIT**.
3. **Display:** keep the blended overall number, with the three scores beneath it.
4. **Japan DCF:** use the live JGB 10-year yield for `.T` tickers, with a fixed fallback (~2%) when unavailable.

**Still open:** where the verdict log lives (needs persistence; there is none today). Needed before build step 2.

---

## 9. Factor review and model v1 proposal (DRAFT, 2026-10-25)

Owner goal: one model that uses everything that matters (company numbers, valuation, technicals, news, macro, rates and central banks, currencies, tax) and makes money over 6–24 month holds.

**What "works" means here.** No model can promise profits. The target we can measure: over rolling periods, the stocks the model calls BUY beat simply holding the index (TOPIX for Japan, S&P 500 for US) **after costs and tax**, with smaller drawdowns. If it can't, the honest answer is the index fund. Every factor below earns its place only if the backtest (§7 step 3) or the forward log shows it helps.

### 9.1 Problems in today's code (fix first; these change live verdicts)

| # | Problem | Where | Effect today |
|---|---|---|---|
| P1 | Macro uses **absolute index levels** (S&P > 5,000 = bullish, Nikkei > 38,000 = bullish). Index levels drift up over time, so these read "bullish" permanently (S&P ~7,700, Nikkei ~64,900). | `macroScore.ts`, `macroRegime.ts` | Regime leans risk-on regardless of conditions |
| P2 | `macroRegime.marginOfSafetyBonus` is **never used** by the verdict. The design says "new BUY verdicts need a 25% margin of safety", but the engine doesn't apply it. | `verdictEngine.ts` | A caution regime changes no verdict |
| P3 | Interest rates are fetched (`^TNX`) but **not used**. The DCF risk-free rate is a fixed 4.5% for every stock, Japan included (live JGB decided in §8.4, not built). | `params.ts` `dcf.riskFreeRate` | Fair values ignore rate moves; Japanese fair values too low |
| P4 | USD/JPY scores the **same for every stock**. A weak yen helps exporters (Toyota, TDK) and hurts importers. | `macroScore.ts` | Currency effect has the wrong sign for many stocks |
| P5 | The technical score mixes **opposite ideas**: oversold +2 and near 52-week low +1 (buy the dip) with below 200-day average −1.5 (follow the trend). They partly cancel. | `verdictEngine.ts` | Technical score is mostly noise |
| P6 | News is a **keyword count** on English headlines ("deal" +, "debt" −). | `newsService.ts` | Weak signal; fine at 6%, shouldn't grow |
| P7 | Overall is a weighted average of scores that all start at 5: BUY (> 7) needs nearly everything good, and very poor Health can be hidden by great Value. | `verdictEngine.ts` | Addressed by the gates in §3 |
| P8 | The FCF-based DCF doesn't fit many large Japanese companies. Live check 2026-10-25: no fair value at all for Toyota, TDK, KHI, MUFG, SoftBank (negative or missing FCF: finance arms, banks, holding companies); fair value ~4× the price for MHI and Sony (one-off cash flows, e.g. defense advance payments, Sony's financial arm). | `dcfAdvanced.ts` | Valuation score runs without MoS, or with a maxed-out MoS that means nothing |

| P9 | Sector benchmark keys ("Auto Manufacturing", "Telecom"…) didn't match Yahoo's sector names ("Consumer Cyclical", "Communication Services"…), so most stocks were scored against the generic default bands. Same in the Japan gate thresholds. | `benchmarks/industries.ts`, `japanFilter.ts` | Wrong P/E, ROE, margin and D/E bands for e.g. Toyota, SoftBank |
| P10 | `balanceSheet.shareholderEquity` from the quoteSummary snapshot is 0 for every ticker (statement history has the right values). | `yahooFinance.ts` | Buffett fair value and Graham book value missing; fallback ROE and D/E can't be computed |
| P15 | Holding companies whose profit comes from investment gains get an earnings-based fair value. SoftBank (9984, 2026-10-25): operating margin −11.5%, FCF −¥2.2T, trailing EPS ¥859 (gains) vs analyst estimate ¥132 → blended ¥495 → fair value ¥6,835 vs price ¥4,276, plus "37% below fair value" and "below entry" reasons. Owner flagged it. | `fairValue.ts`, `dcfAdvanced.ts` | Misleading fair value and bullish reasons; inflated Valuation score (8.5) |

**Status:**
- P1–P3 fixed 2026-10-25: trend-based regime (`regime` params); MoS bonus applied via `requiredMosBonus`; live US 10Y and MoF JGB 10Y in the DCF (`dcf.riskFreeRateJp` fallback); terminal growth capped at the risk-free rate.
- P8 fixed 2026-10-25 (`formulas/fairValue.ts`): cash-flow base averaged over 4 years; earnings after reinvestment when FCF ÷ earnings is outside 0.5–1.5 (no net-debt subtraction on that basis); P/B–ROE for Financial Services; beta floor 0.8; fair value capped at 1.5 × EPS × sector fair P/E (cap only; raising invented bargains, e.g. SoftBank). Details in [CALCULATIONS.md](CALCULATIONS.md) §5.
- P9 fixed 2026-10-25: `resolveSectorKey` maps Yahoo industry first, then sector, then sector alias, for both tables. Industrials and Basic Materials still have no own set.
- P8 revised 2026-10-25 after the owner flagged MHI (¥1,892 looked too low): cash flow now starts from current earnings (trailing EPS blended 50/50 with the analysts' current-year estimate, ≥ 3 analysts) × usual cash conversion, instead of a 4-year FCF average; analysts' expected growth joins the growth median; Industrials and Basic Materials bands added; verdict decided on the displayed (rounded) score. MHI → ¥2,669.
- P10 fixed 2026-11-15: `completeBalanceSheet` fills the snapshot from the newest statement period. Two bugs it had been hiding are fixed with it: the Graham lens used total equity as book value *per share*, and the Buffett lens ran its own DCF on Yahoo's unreliable TTM free cash flow (it now shows the verdict's fair value).
- Data to verify: Yahoo data for 8766.T (Tokio Marine) looked inconsistent on 2026-10-25 (price ¥572, 28.2 B shares).

### 9.2 Factor map

Rule of thumb: **company numbers decide the score; market conditions decide how strict we are; technicals and events decide timing.** Macro, rates and events act as caps and required margin of safety, not averaged points (as §2.1 says).

| Factor | Layer | Role in model v1 | Data |
|---|---|---|---|
| **Quality**: ROE/ROIC level and 5-year stability, margin trend, FCF ÷ net income (earnings quality), net debt ÷ EBITDA, interest cover, share dilution | Quality score | Main input. Five steady years count more than one good year. Dilution > 3%/yr is a red flag (e.g. KHI) | Yahoo statements (4–5 years) |
| **Japan specifics**: 6 TOPIX gates, net cash, P/B < 1 under TSE reform pressure, shareholder returns | Quality + gates | Existing gates (§8.2); net cash credit in Health | Yahoo |
| **Valuation**: DCF margin of safety (primary), P/E vs the stock's own 5-year range, EV/EBIT vs sector, PEG | Value score | MoS stays the main driver; own-history P/E replaces fixed sector bands where data exists | Yahoo |
| **Interest rates** (Fed, BoJ, hikes) | DCF + market layer | (a) **Live 10-year yield in the DCF**: US 10Y for US stocks, JGB 10Y for `.T`, so rate moves reprice fair values directly. (b) Rate direction: 10Y up > 0.5 pt in 3 months → stricter regime. (c) Curve 10Y − 3M inverted → stricter regime | `^TNX`, `^IRX`; JGB from Japan MoF daily CSV |
| **Events**: FOMC, BoJ, CPI, jobs, the company's results date | Market layer (eventRisk) | No points. Within N sessions of a high-impact event or results: warning on new BUY, position size halved (portfolio layer) | Existing calendar data |
| **Market regime** | Market layer | Replace index levels (P1) with **trend**: index vs 200-day average, drawdown from 52-week high, VIX, credit stress (HYG ÷ LQD trend). risk-on / neutral / risk-off → +0 / +5 / +10 pt required MoS (fixes P2) | Yahoo prices |
| **Currencies** | Stock + portfolio layer | (a) Per-stock **FX sensitivity** from 2 years of weekly returns vs USD/JPY (exporter vs importer), replacing the flat score (P4). (b) Extreme yen moves raise risk for high-sensitivity stocks. (c) Show US stock returns in JPY for a yen-based investor | `JPY=X` + price history |
| **Technicals** | Expectations + timing | Split by purpose (fixes P5): **trend** (vs 200-day) and **12-month momentum excluding the last month** feed Expectations; **overheating** (RSI > 80, > 20% run-up in 10 sessions, volume spike) caps at WAIT (gate 5); **oversold** only flags "possible entry" when Quality and Value already pass | Price history |
| **Analyst expectations**: estimate revisions (up vs down, 30 days), earnings surprises, target gap | Expectations | Revisions are among the better-documented signals; add before growing news | Yahoo `earningsTrend`, `earningsHistory` (not fetched yet) |
| **Priced-in check**: growth implied by the price (reverse DCF) vs analyst growth | Expectations | Feeds the "Is the good news already in the price?" card | Derived |
| **News** | Expectations (small) + flags | Sentiment ≤ 5%. Add **event flags** instead of points: share offering, guidance cut, scandal, M&A. Flags show as reasons and can cap | Yahoo news |
| **Tax** | Position + portfolio layer only | See 9.3 | Owner's account types |

### 9.3 Tax (assumes a Japan tax resident; owner to confirm)

Tax doesn't make a stock better or worse, so it stays out of BUY / WAIT / AVOID. It changes what a decision is worth to the user:
- Taxable account: gains and dividends taxed at 20.315%. Switching from a winner costs that tax now, so a replacement must clear a higher bar. Position layer shows "after-tax gain if you sell today".
- NISA: tax-free, but losses can't offset other gains, and the 10% US withholding on US dividends can't be reclaimed. Placement hint (information only): growth stocks suit NISA better than US dividend payers.
- December: list positions with unrealised losses (possible offset against realised gains). A reminder, not advice.
- The app states rules; it doesn't give tax advice. Details to be checked with a tax adviser.

### 9.4 How we find out if it works

1. **Price-only signals first** (trend, momentum, overheating, regime): Yahoo has 20+ years of prices, so these can be tested properly now. Fixtures from §7.
2. **Fundamental signals need point-in-time history.** Yahoo gives ~4–5 years and only today's listed companies (survivorship bias). Options: SEC EDGAR company facts (free, US) and JPX J-Quants (Japan, paid plans). Owner decision.
3. **Forward test from day one:** every verdict goes into the verdict log; each month compare the BUY list with the index. The one test that can't be overfitted.
4. **Against overfitting:** few parameters, fit on one period and check on a later one, prefer rules with outside evidence (value, quality, momentum, revisions).
5. **Success bar** (proposal): BUY basket beats the benchmark by ≥ 2 pt/year after costs and tax over rolling 3-year windows, with max drawdown no worse than the index.

### 9.5 Order

Superseded by the plan in **§10.3**, which merges this list with the principles in §10.

### 9.6 Owner decisions (2026-10-25)
1. **Approved:** factor map (9.2) and order (9.5). Start with P1–P3.
2. **Tax:** Japan resident. Uses NISA up to its limit; anything above goes to a taxable account. So the position layer needs the account type per position (NISA / taxable), and tax effects apply only to the taxable part.
3. **Home currency:** JPY. Show US stock returns in yen.
4. **Japan first.** US data (EDGAR) and US-specific work wait until Japan works. Source for point-in-time Japanese fundamentals still to choose (J-Quants or other).
5. **Success bar** (left to Claude): Japan BUY basket beats **TOPIX total return** by ≥ 2 pt/year after costs over rolling 3-year windows, with max drawdown no worse than TOPIX. Tax is ~0 inside NISA, so measure before tax first and check the taxable case separately.

---

## 10. Investing principles and the plan (2026-10-25)

The owner adopted the core lessons of *The Intelligent Investor* (Graham) and *The Psychology of Money* (Housel). In one sentence: **you don't need to predict every outcome; buy only when the plausible reward clearly outweighs the plausible loss, and make sure no single mistake can do lasting damage.** This section checks each principle against the model and turns the gaps into plan items. It describes what to build; nothing in §10 is built unless marked done.

### 10.1 Principles vs the model

| # | Principle | Already in the model | Gap |
|---|---|---|---|
| 1 | **Conservative value** (Graham): estimate what a business is worth cautiously, not optimistically | Cash conversion capped at 100%, growth inputs clipped and shrunk halfway to long-run growth, beta floor 0.8, sanity cap 1.5 × EPS × sector P/E ([CALCULATIONS.md](CALCULATIONS.md) §5) | Cost of equity for Japan (JGB 2.9% + 0.8 × 5.5% = 7.3%) is below what the market demands (Toyota trades at ~9× earnings); the cap still binds for Toyota and Hitachi. One number is shown as if certain. |
| 2 | **Margin of safety**: pay well below that value, to leave room for error | MoS steps in the valuation score, regime bonus (+5 / +10 pt), entry at 70–75% of fair value | Required discount is the same whether the value is solid or shaky (earnings basis, capped value, missing data). |
| 3 | **A good company is not a good investment at every price** | Quality and value are separate sub-scores | They are averaged together, so great quality can carry an overpriced stock (and the reverse). Gates 2–3 (§3) fix this; not built. |
| 4 | **Mr. Market**: don't follow the market's mood; wait for a sensible price | Market regime (§9 P1–P2); overheating and "priced-in" caps planned (§3 gate 5) | Expectations score not built. |
| 5 | **Upside vs downside, not prediction**: compare plausible gain with plausible loss; never treat made-up probabilities as precise | Design shows "Upside vs downside 2.4 : 1"; gate 6 (§3) planned with the stop-loss as the downside | No bear-case value: downside is only the user's stop. |
| 6 | **Survival first** (Housel): no single loss may wipe you out | Stops and theme cap in the design (S-05); portfolio layer planned (§2.5: 1–2% risk per position, theme cap ~30%) | Not built. |
| 7 | **Judge decisions, not outcomes**: a good decision can lose money, a lucky one can win | Verdict log planned (inputs, scores, verdict) | The log should also store the parameter version and reasons, so a verdict can be reviewed on what was known then. |
| 8 | **Tails**: a few big winners drive results; you can be wrong often and still do well | Success bar is basket return vs TOPIX (§9.6.5), not hit rate | Exit plan sells everything by fair value + 20% (design S-02/S-05), which caps the winners that make the result. |

**Deliberately not adopted:** an expected-value calculator with user- or model-chosen probabilities (bull 30% / base 40% / bear 30%). Both books warn that the odds are never known precisely; the app shows **ranges and ratios**, not probability-weighted returns that look more certain than they are.

### 10.2 What changes (proposed)

Status: all approved 2026-10-25 (§10.4). Not built yet.

- **P11 Japan cost of equity from the market.** Set the Japanese equity risk premium so the cost of equity matches what TOPIX actually implies (earnings yield + long-run growth), instead of the global 5.5%. Keeps fair values conservative where low JGB yields and low betas make everything look cheap. *(Principle 1)*
- **P12 Bear / base / bull values.** From the existing sensitivity grid: **bear** = discount rate +1 pt and growth −2 pt (and the earnings basis if FCF is shaky), **base** = today's value, **bull** = the opposite. Show the range on S-02 ("Fair value ¥2,400 – ¥3,000"), which the design already expects. *(1, 5)*
- **P13 Reward-to-risk gate.** BUY needs (base − price) ÷ (price − bear) ≥ 2, alongside the stop-loss version of gate 6. If the bear value is above the price, the downside is the stop. *(5)*
- **P14 Margin of safety scaled by uncertainty.** +5 pt required discount when the value is on the earnings basis, was capped, or confidence < 50%. *(2)*
- **Gates 2–3** as already specified (§3): quality floor first, then the value decision. *(3)*
- **Verdict log = decision journal**: store inputs, scores, reasons, parameter version and data date, so each verdict can be judged on what was known at the time. *(7)*
- **Exit plan: let the last part run** (approved): take profits in the first two steps as designed, but replace "sell the rest at fair value + 20%" with the user's trailing stop. *(8)*
- **Portfolio layer** keeps "survival first" concrete: risk per position to the stop ≤ 1–2% of the portfolio, theme cap, max per stock. *(6)*

### 10.3 Plan (replaces §9.5)

| # | Step | Principles | Status |
|---|---|---|---|
| 1 | §9 P1–P3, P8, P9; MHI fair-value revision; conservative growth (clip + shrink) and conversion cap | 1, 4 | **Done** 2026-10-25 |
| 2 | P10: shareholder equity from statement history | — | **Done** 2026-11-15 |
| 2b | P15: no fair value when earnings don't come from operations (operating margin ≤ 0 while profitable); P/E, PEG, ROE and net margin not scored; reason shown. Holding companies would need net asset value (holdings − net debt), which our data lacks | 1 | **Done** 2026-10-25 (owner approved). SoftBank: no fair value, WAIT 6.3 → 4.6 |
| 3 | P11: Japan cost of equity from TOPIX | 1 | **Closed, no change** 2026-11-19: TOPIX P/E 14.7 (div. yield 1.9%) implies a cost of equity of ~7.5% (premium ~4.6%). The model already uses 7.3% for low-beta large caps (beta floor 0.8) and 8.4% at beta 1, so it is at or above the market's rate. Owner kept the 5.5% premium as the conservative choice. Toyota's low P/E is company-specific; P12 and the Expectations score handle that |
| 4 | P12 + P13 + P14: bear/base/bull values, reward-to-risk gate, uncertainty-scaled margin of safety | 1, 2, 5 | P12 **done** 2026-11-19 (range shown on S-02; CALCULATIONS §5.7). P13 **done** 2026-11-19 (gate in CALCULATIONS §6.4; no fair value → gate skipped; risk = larger of bear gap and 15% stop). P14 **done** 2026-11-19 (+5 pt for earnings-basis or capped value, or 2+ core inputs missing; confidence < 50% was not used as a trigger because confidence depends on the score, which depends on the discount). Also 2026-11-19: P/B–ROE uses the lower of latest and 4-year average ROE (ORIX ¥14,232 → ¥5,717) |
| 5 | Database + verdict log as decision journal (SQLite, moved to Postgres 2026-12-25; tables in DATABASE.md) | 7 | In progress: local Postgres done 2026-12-25; live site on Neon waits for the owner's Neon project (`npm run db:push` built 2026-12-25, steps in DATABASE.md §5) |
| 5b | **Portfolio + your rules + daily check + alerts** (moved up by owner 2026-11-19): register positions (price, shares, date, NISA/taxable); daily check against take-profit steps, trailing stop from peak, stop-loss, verdict changes; alerts phrased as the user's own rules (FIEA). **Steps:** 1. tables + daily-check logic with tests; 2. screen to enter positions and sales, alert list; 3. daily price fetch and scheduled run. **Step 1 built 2026-12-09** (CALCULATIONS §11, DATABASE §1a). **Step 2 built 2026-12-09**: `/portfolio` page with positions, sales, alerts and rules, "Check now" runs the check with live prices; API local only until sign-in. **Step 3 built 2026-12-10, owner option A**: the check runs by itself when the page is opened after a Tokyo or New York close (CALCULATIONS §11). Not chosen: B, a scheduled run with Windows Task Scheduler (`npm run daily-check`, PC must be on); C, B plus a notification (Windows, LINE or email); revisit C once the app is hosted with sign-in. Choices made in step 1, **confirmed by the owner 2026-12-09**: the trailing stop is armed only after take-profit 2 (the last part, §10.4.2); stop and take-profit alerts fire once per position, verdict changes every time; take-profit levels follow the latest logged fair value, the stop is from the user's buy price; trailing stop 10% by default; shares rounded down to whole shares (100-share lots not enforced) | 6, 8 | **Done**: steps 1–2 2026-12-09, step 3 2026-12-10 |
| 5c | **Falling-knife warning + risk measurement**: value × trend table (cheap but falling → buy in steps or wait for the trend to turn); volatility, worst drop, loss if stop hit as % of portfolio, position size so one stop costs ≤ 1–2%, concentration and correlation, portfolio vs TOPIX. **Steps:** 1. portfolio value (positions + cash, owner 2026-12-10), loss if every stop is hit, weight per stock and sector against the user's limits; 2. position size on the verdict card; 3. falling-knife guidance (value × trend); later: volatility, worst drop, correlation, portfolio vs TOPIX. **Step 1 built 2026-12-10** (CALCULATIONS §11.1). **Step 2 built 2026-12-10** (CALCULATIONS §11.2): "your size" on BUY cards from the portfolio total and the user's rules, 100-share lots in Tokyo; shares already held are shown, not subtracted. **Step 3 built 2026-12-10** (CALCULATIONS §6.4, §11.2): "falling" now means price under both the 50- and 200-day averages (was technical score ≤ 4, which an oversold RSI could hide; param `gates.fallingTechnicalMax` removed); the card offers thirds in whole lots: now, back above the lower average, above the higher one, each while still BUY. Choices for the owner to confirm: thirds (not halves); steps triggered by the averages rather than by time or by lower prices (averaging down into a fall is what the warning is about). No verdict changed. Defaults chosen in step 1, for the owner to confirm: 1% risk per position (low end of §2.5's 1–2%), 20% per stock (no figure was set before), 30% per sector (§2.5 theme cap); sector = Yahoo's sector (theme groups come later); the loss uses the stop that applies now (trailing stop once armed) | 5, 6 | Approved; steps 1–3 **done** 2026-12-10; volatility, worst drop, correlation between holdings and open positions vs TOPIX / S&P 500 since each buy date **done** 2026-12-25 (display only, CALCULATIONS §11.1; vs-index method is Claude's simple default: price only, cost-weighted, open positions; a time-weighted portfolio return with cash flows is not built) |
| 5d | **Verdict gates instead of the average** (owner, 2026-11-23): AVOID if quality < 3 or overall < 4; BUY needs quality ≥ 5.5, valuation ≥ 8, a fair value and 2 : 1; trend only adds a falling-price warning. Also: free cash flow from annual statements; Tech Hardware and Semiconductors bands. Thresholds are first guesses for the backtest to check. Open issue: banks score low on Health (current ratio and D/E don't fit banks), so MUFG/SMFG show AVOID | 3, 4 | **Done** 2026-11-23 |
| 5e | Pharma band separate from biotech (fair P/E 16 vs 25); analysts' next-year EPS growth added to the growth inputs (owner, 2026-11-23, after Astellas: fair value ¥6,122 → ¥5,170, still BUY). **Known limit:** events beyond the analysts' 2-year estimates (e.g. Xtandi patent expiry hitting later years) are invisible to the model; the planned Expectations / priced-in check is the proper tool | 1 | **Done** 2026-11-23 |
| 5f | Financials (banks, insurers, leasing): Health from equity ÷ assets instead of current ratio and D/E; free cash flow not scored (owner, 2026-11-23). MUFG AVOID 3.7 → WAIT 4.0. Follow-up (owner, 2026-11-23): **AVOID only for a weak business** (quality < 3); expensive but sound stocks are WAIT (SMFG AVOID 2.9 → WAIT) | 3 | **Done** 2026-11-23 |
| 5g | Tokio Marine (owner, 2026-11-23): price ¥577.5 and 28B shares were **correct** (15:1 split, Sep 2026); Yahoo's trailing EPS was wrong (−¥4.29). EPS now taken from the statements whenever Yahoo contradicts them (CALCULATIONS §2). **Open question:** insurers' fair value via P/B–ROE stays low (¥223 vs ¥577.5) because accounting ROE (~8%) uses equity swollen by unrealized gains on shareholdings, while analysts expect EPS to nearly double (¥19 → ¥34.5). Options: an insurer-specific ROE (forward or adjusted), or value insurers on earnings instead of book | 1 | **Done** 2026-11-23. Method decided (owner): insurers valued on earnings (DCF, earnings basis), banks stay on P/B–ROE. Tokio Marine fair value ¥223 → ¥378 (range ¥282–¥478; price ¥577.5, still expensive at P/E 30 on reported EPS); MS&AD ¥8,182 (capped) vs ¥5,081 |
| 5h | Takeda (owner, 2026-11-25: "cant be right?"): fair value ¥396 vs price ¥7,353. Two causes. (1) Yahoo's latest annual row contradicted itself (net income −¥152B, diluted EPS +¥119.64), and the EPS override trusted net income → EPS −95 → no override now when a row's own EPS and net income disagree in sign. (2) FCF above net income every year (Shire amortisation, impairments) sent the DCF to the earnings basis at half of depressed earnings → average FCF when FCF ≥ net income and > 0 in all of ≥ 3 years (never above the latest year); the sanity cap then uses FCF per share instead of EPS. CALCULATIONS §2, §5.2, §5.6 | 1, 4 | **Done** 2026-11-25. Takeda ¥396 → ¥7,074 (range ¥4,928–¥7,074), stays WAIT (price implies 12.5% growth vs model 13.3%). Astellas also qualifies: ¥5,183 BUY → ¥3,666 WAIT (avg FCF ¥131/share below blended EPS ¥215). 12 other tickers checked, unchanged |
| 5i | JX Advanced Metals (owner, 2026-11-25, comparing FCF with Google Finance): the FCF figures differ by definition (ours OCF − capex; Google levered FCF), but the check showed the earnings basis credited 88% of profit (1 − growth ÷ ROE) while only 33% became free cash over 4 years → payout capped at the cash conversion when it is positive but below 0.5; FCF definition note added to the Financials tab. CALCULATIONS §5.2 | 1, 4 | **Done** 2026-11-25. JX ¥3,268 BUY → ¥1,203 WAIT; Daiichi Sankyo ¥3,678 → ¥1,896 (WAIT); Tokyo Ohka ¥7,882 → ¥2,477 (WAIT). 19 other tickers unchanged |
| 5j | **Modern practice review** (owner, 2026-11-30, §10.5): track record vs TOPIX first, with test rules fixed up front; no quality discount and no momentum gate until backtested; P/B < 1 as a Japan signal; durability check needs EDINET or J-Quants. Unused Graham intrinsic-value formula (4.4% bond yield) deleted | 1, 8 | Decided; priority order in §10.5. Order (owner, 2026-11-30): 5b and 5c first, then the TOPIX track record. Data: EDINET first |
| 5k | JX Advanced Metals lens values (owner, 2026-12-01: Lynch ¥15,331 vs Graham ¥1,745 vs fair value ¥1,183). Yahoo's `earningsGrowth` (+85.8%) is one quarter vs a year ago, and it drove the Lynch fair value, PEG (Yahoo 0.10 → +1.5 valuation), technical growth points, the Lynch category and reasons. Now one growth figure for the page: the DCF's conservative growth; PEG = P/E ÷ (growth + dividend yield), only for growth ≥ 5%; Lynch fair value capped at 25% growth, none for slow growers. CALCULATIONS §2, §6.2, §7 | 1, 4 | **Done** 2026-12-01. 22 tickers checked: no verdict changed (Toyota stays BUY); valuation sub-scores fell where Yahoo's PEG < 1 had added points (JX 5.5 → 4.0, Tokyo Ohka 3.5 → 1.0, MUFG 4.0 → 2.5). Lynch values: JX none (slow grower), ORIX ¥109,727 → ¥4,104, Advantest ¥121,104 → ¥11,693 |
| 5l | Mitsubishi Materials (owner, 2026-12-02, after a 3-stock review): BUY built on a one-off gain. Only 1 analyst, so the ¥1,148 estimate wasn't used; the cause was Yahoo's 12-month figures (EPS ¥1,189 vs ¥311 statement, quarterly growth +630%, ROE 22% vs 5.5%). Now: when Yahoo's EPS is overridden, its quarterly growth and ROE aren't used either (ROE from statements); a one-off analyst estimate (> 2× trailing, not confirmed next year) is not blended into EPS or used as growth. CALCULATIONS §2, §5.2, §5.4 | 1, 4 | **Done** 2026-12-02. Mitsubishi Materials BUY 6.5 → WAIT 5.0 (fair value ¥6,522 → ¥3,514). Side effects: ORIX score 5.5 → 5.2 (ROE 19.7% → 10.0%), Sony 5.1 → 4.4, Renesas 4.6 → 3.9 (fair value ¥1,411 → ¥625), Tokio Marine 3.6 → 3.5; no other verdict changed (24 tickers). **Open (proposed next):** the EPS check compares Yahoo's 12-month EPS with the last *annual* statement, which can be stale (Renesas: Dec 2025 loss, ~¥606B profit in the four quarters since) or hold a one-off (Sony spin-off loss; Takeda again since Yahoo dropped the row's diluted EPS). Fix: compare with the sum of the last four quarterly statements and treat one-off quarters separately |
| 5m | Investor cards and screener (owner, 2026-12-03, after Kubota showed Buffett "AVOID" under its own buy-below and Graham "buy below ¥2,000"). (1) Card verdict = business fit + price (AVOID ≤ 1/3 of checks, BUY ≥ 2/3 and price ≤ buy-below, else WAIT). (2) Buffett ROE bar 10% for Japan (15% US). (3) Graham modernised: sector fair P/E, net cash or current ratio > 1.5, profit in each of 4 years, TSE bonus check (P/B < 1, ROE ≥ 8%); buy-below = Graham number (the old 80%-of-price cap removed). (4) One shared analysis (`lib/analysis/analyzeStock.ts`) for the stock page and the screener; the screener now also fetches news and price history, so its verdicts match the page (saved AI research only). Screener list stays the fixed 31 tickers. CALCULATIONS §1, §6.4, §7 | 1, 8 | **Done** 2026-12-03. No main verdict changed on the stock page (12 tickers). Cards: Kubota Buffett AVOID → WAIT, Graham buy-below ¥1,993 → ¥3,614; Tokyo Electron, Tokyo Ohka, Chugai Buffett BUY → WAIT (priced above buy-below); TDK Buffett WAIT → BUY. Screener rows may change where news or the trend moved the score |
| 5n | Screener scans the **full Nikkei 225** (owner, 2026-12-03). List from Wikipedia (as of April 2026; Nikkei's site blocks automated downloads), all 225 codes checked against Yahoo; update after each April/October review, or replace with the official list. No API cost (saved AI research only); ~900 Yahoo requests and a few minutes per scan; one retry per failed stock. CALCULATIONS §1 | 8 | **Done** 2026-12-03 |
| 5o | **Own calculations + second data source** (owner, 2026-12-03, after the JAL/JR West capex error): take only raw reported figures from a source, calculate every ratio (EPS, BPS, P/E, P/B, ROE, FCF, margins, D/E, beta…) ourselves, compare raw figures with an official source (EDINET, J-Quants Free, SEC EDGAR) and flag disagreements instead of choosing silently; tests against the companies' own printed EPS/BPS. Full list, formulas, sources and order in [`DATA_PLAN.md`](DATA_PLAN.md) | 1, 8 | Steps 1–2 **done** 2026-12-03 (capex rule; own ratios incl. 12-month EPS from quarters and weekly beta vs TOPIX/S&P 500, adjusted 2/3 measured + 1/3 × 1.0 by owner choice over raw or Yahoo's beta, compared with Yahoo's; CALCULATIONS §2, §2.1). Step 3 (EDINET) **done** 2026-12-10: check `npm run edinet-check` (CALCULATIONS §2.3) and official net income, equity and operating cash flow replacing Yahoo's where more than 1% apart (§2.3.1; changes live verdicts). Step 5 (SEC EDGAR for US) **done** 2026-12-10 (CALCULATIONS §2.4). Steps 4 and 6 open |
| 5p | **Dividend per share on the verdict** (owner, 2026-12-03): the full-year total per share and per 100 shares, with the yield; the statement's dividends paid ÷ shares shown as a cross-check, warning when they differ by more than 25%. Display only, no score change. CALCULATIONS §2 | 1 | **Done** 2026-12-03 |
| 5q | **Simulator** (owner, 2026-12-03; contents to be decided). First idea: *buy N shares at price A, price moves to B* → gain or loss in yen, with a choice of **before tax / after tax (taxable account, 20.315% on gains and dividends: 15.315% national incl. reconstruction tax + 5% local) / NISA (0%)**. Other candidates: dividends received over X years (with or without reinvestment, with the dividend growing or flat); total return = price change + dividends; break-even price after fees; loss if the user's own stop is hit; for US stocks, the yen result including the exchange rate and the 10% US withholding tax on dividends (not refundable inside NISA). Inputs and wording follow FIEA: it shows arithmetic on the user's own numbers, never a recommendation | 1 | **Built** 2026-12-10 (owner: "do all, your picks"; CALCULATIONS §11.3): page `/simulator` with buy N at A, sell at B, dividends over the hold, fee per trade, NISA / taxable (20.315%), Japanese or US stock (both exchange rates, 10% US withholding), break-even after fees, quick −15% (stop) to +50% buttons; the verdict card links to it prefilled. Not built: dividend reinvestment over X years, foreign tax credit, loss offsetting |
| 5r | **Cyclical companies** (owner, 2026-12-03, after Kioxia, Mitsui OSK and Inpex showed +140–180% upside on peak earnings). 34 Nikkei 225 stocks by Yahoo industry (chips and chip equipment, shipping, oil and gas, coal, steel, metals, commodity chemicals, paper, cement; housebuilders and airlines added the same day at the owner's request): fair value on the **lower of trailing EPS and the 3–5-year average** (the short average can itself be a peak: shipping after 2022), no analysts' forecasts, **zero growth** including the terminal value. CALCULATIONS §5.1a | 8 | **Done** 2026-12-03. Nikkei 225 BUYs 13 → 8: Kioxia, Mitsui OSK, Inpex, Kawasaki Kisen, Taiheiyo Cement BUY → WAIT; no other verdict changed. Housebuilders (Residential Construction) added later the same day and, at the owner's request, **valued on earnings** (`isHousebuilder`, CALCULATIONS §5.1: land and homes for sale keep free cash flow far below profit): Haseko BUY → WAIT (fair value ¥3,618 → ¥2,003 against ¥2,550: cycle-average EPS ¥193 vs ¥250 trailing, zero growth), Sekisui House stays WAIT (¥681 → ¥3,380 against ¥3,393); Nikkei 225 BUYs 8 → 7. Airlines added later the same day (after step 5v flagged ANA at 2.1× the price): **ANA WAIT → BUY** (fair value ¥6,773 → ¥4,559 against ¥3,249, reward ÷ risk 2.7; the too-good warning no longer applies), JAL stays WAIT (¥3,401 → ¥1,874 against ¥3,541); BUYs 6 → 7 Open: the scores still use reported P/E (a peak P/E looks cheap); chip-equipment makers with secular growth (Advantest, Tokyo Electron) get very low values; more history (EDINET, step 5o) would allow a full-cycle average |
| 5s | **What moves this company** (owner, 2026-12-03, after asking what could hurt Haseko): a card on the verdict that lists the outside factors that raise or cut the company's profit, each with its direction and why, so the investor knows what news to watch. Factors: **yen** (weak yen helps exporters, hurts importers and domestic builders through material costs), **Japanese interest rates** (BOJ hikes: banks and insurers gain, property, construction and indebted companies lose; mortgage rates and housing demand), **US rates**, **oil and commodity prices**, **construction and labour costs**, **China demand**, **consumer spending in Japan**, **regulation** (e.g. the 2024 overtime cap for construction and logistics). Proposed source: (1) a fixed, documented table by Yahoo industry (same mapping as the sector bands), (2) company detail from the AI research (export share, overseas sales, debt and floating-rate exposure, order backlog), (3) where data allows, measured: the stock's weekly sensitivity to USD/JPY and to the JGB 10-year yield over 2 years. Display only at first, no score change; worded as risk factors, never as advice (FIEA). Contents to be decided with the owner | — | **Option 1 built** 2026-12-10 (owner: "do all, your picks"; CALCULATIONS §7.1): fixed table of 20 industry profiles, 19 factors with direction and reason, plus a high-debt check; card on the verdict page, display only. Option 3, measured yen sensitivity apart from TOPIX, **built** 2026-12-25 (CALCULATIONS §7.1); JGB sensitivity and option 2 (AI research detail) not built |
| 5t | **Error-proofing, step 1: verdict snapshot** (owner, 2026-12-03: "make this app as less prone to error as possible … but not too crazy"). A script runs the analysis over the whole Nikkei 225, saves every verdict, score, fair value and the main inputs to a file, and compares with the previous snapshot: which stocks changed verdict and which fair values moved more than 10%, with the inputs that moved. Run before and after every rule change: `npm run snapshot`. CALCULATIONS §10 | — | **Done** 2026-12-03 |
| 5u | **Error-proofing, step 2: data warnings block a BUY** (owner approved 2026-12-03). A figure that looks wrong → amber box on the card, ⚠ in the screener, −10 confidence each, and the stock **cannot be a BUY** (WAIT with the reason). Warnings: our EPS, P/B or share count vs Yahoo's of opposite sign or more than **1.5×** apart (smaller gaps are mostly timing and only shown); unusual items after tax more than **half** of 12-month profit; free cash flow unknown. Only moves BUY → WAIT. CALCULATIONS §6.4a | — | **Done** 2026-12-03. No verdict changed today (7 BUY / 212 WAIT / 6 AVOID; none of the 7 BUYs has a warning). Warnings on 34 stocks for EPS, 15 FCF unknown, 4 one-off profit (Archion, SoftBank Group, Denso, Yamato), 3 share counts (Keyence, Renesas, TOPPAN), 1 book value (Nidec), all already WAIT or AVOID. Would have stopped this autumn's false BUYs: Kioxia and Mitsubishi Materials (EPS ¥347 vs ¥758, ¥311 vs ¥1,189), Tokio Marine (sign), JAL (FCF unknown). First rule tried (net income above operating income) dropped: it blocked Toyota and flagged the trading houses, Shionogi and Nintendo, whose extra profit is recurring affiliate and interest income |
| 5v | **Error-proofing, step 3: too good to be true** (owner approved 2026-12-03). Fair value more than **2×** the price → data warning `too-good`: no BUY, "check before relying on it" with the ratio, −10 confidence (JAL +400% and Kioxia +142% were data or cycle errors; real bargains that large are rare). Only moves BUY → WAIT. CALCULATIONS §6.4a | — | **Done** 2026-12-03. Snapshot: **ANA BUY → WAIT** (fair value ¥6,773 vs price ¥3,251, 2.08×); BUYs 7 → 6. Also flagged, already WAIT: Rakuten, Nippon Express, Daiwa House, NTN, Sharp. ANA's value rests on today's 12-month EPS ¥380 (Yahoo ¥305) after the travel recovery, a WACC of 7.2% (beta at the 0.8 floor) and 1.4% growth; airlines are not on the cyclical list (open question for the owner) |
| 5w | **Error-proofing, step 4: hand-checked tests** (owner, 2026-12-04). Figures copied by hand from the companies' own 決算短信; our pipeline code must reproduce the printed ROE and book value per share (within 1%), and the snapshot compares Yahoo's raw figures (net income, equity, shares, operating cash flow) with the official ones. CALCULATIONS §2.2, DATA_PLAN §4 | — | **Done** 2026-12-04 for **Toyota** (IFRS) and **Haseko** (J-GAAP): ROE and BPS match; Yahoo's 4 raw figures identical to the official ones. Found: our EPS divides by today's shares, the company by the year's average (Haseko +1.3% with buybacks), kept on purpose and documented. Free cash flow can't be checked from the 決算短信 (no capex line). Takeda skipped (results re-filed 2026-06-05 after a US jury verdict); the exchange's site (JPX) refuses automated downloads. Open: add MUFG, Takeda, Kubota and a US company (SEC EDGAR) |
| 5x | **Owner earnings for growth reinvestors** (owner, 2026-12-03, after McDonald's Japan showed a fair value of ¥2,214 against ¥10,170: "this cant be right"). When cash conversion is below 0.5 only because the company invests well beyond upkeep (capex ≥ 1.5× depreciation over 3–4 years) and revenue grows ≥ 3% a year, growth investment is not charged: earnings × (1 − long-run growth ÷ ROE) instead of earnings × conversion. Not for cyclicals, railways or utilities. CALCULATIONS §5.2 | — | **Done** 2026-12-03. McDonald's Japan ¥2,214 → ¥5,480, still WAIT (P/E 36). Nikkei 225: 7 stocks use it (Mitsubishi Motors, Ebara, Daiichi Sankyo, Kyowa Kirin, JR Central, Mitsui Fudosan, Daiwa Securities — the last has no effect, valued on P/B–ROE); **no verdict changed**. Fair values: Ebara ¥707 → ¥3,371, Mitsui Fudosan ¥552 → ¥1,784, Kyowa Kirin ¥1,102 → ¥2,874, Mitsubishi Motors ¥117 → ¥261, Daiichi Sankyo ¥1,902 → ¥3,690, **JR Central ¥5,494 → ¥9,406 against ¥4,399: stopped from BUY only by the 2× check (5v)**. Its capex is the Chuo maglev, which earns nothing before the 2030s, and its revenue growth is the post-COVID recovery: a case the rule can't tell apart. **Railways and utilities excluded** (owner, 2026-12-04, `chargesAllInvestment`): JR Central back to ¥5,494 (price ¥4,301, WAIT, reward ÷ risk 1.8); no other stock changed |
| 5y | **Dividend reconciliation** (owner, 2026-12-07, after McDonald's Japan warned on a dividend raise and Credit Saison showed Yahoo's ¥350 against an announced ¥130). Yahoo's rate vs dividends paid per share: agree within 1.25×; `raised` when Yahoo is higher by up to 2× and the paid amount is rising, or higher by more than 2× and the paid amount rose ≥ 1.5× in a year (note, no warning); otherwise more than 2× apart → the **lower** figure is used (warning shows Yahoo's); the rest → warning. Display, yield, payout, Graham card and Japan-filter yield only; not in fair values or verdicts. CALCULATIONS §2 | — | **Done** 2026-12-07. No verdict changed. Paid figure used for 12 Nikkei 225 stocks: Credit Saison ¥124.5 (company ¥130), Sumitomo Pharma ¥0 (dividend stopped), Konica Minolta, Fujitsu, Dowa, BayCurrent, CyberAgent, DeNA, LY, Nexon, Kawasaki Heavy, Archion. **Not all verified**: some may be fast raises the rule can't see (BayCurrent's statements end Feb 2025), or splits. The lasting fix is the company's own dividend from J-Quants (DATA_PLAN step 4) |
| 5z | **Exit price on the card ("sell at ¥xxxx")** (owner, 2026-12-08, after Canon). Show a price level at which the reason for holding is used up, next to Buy Below. **Logic and parameters to be decided.** Starting points already approved: the exit plan's take-profit steps (fair value: 25%; fair value + 10%: half of the rest; the last part rides the user's trailing stop, §10.4.2) and the −15% stop of the 2 : 1 gate. Open questions: one level or the steps; fair value or bear value as the base; how it moves when the fair value is uncertain; cyclical stocks. Wording must stay a level and the user's own rule ("fair value reached: your first take-profit step"), never "sell now" (FIEA). **Options drafted 2026-12-09** (examples: Credit Saison price ¥4,724, fair value ¥7,289, range ¥5,939–¥9,433; CyberAgent ¥1,301, ¥2,207, ¥1,727–¥2,598): **A. The approved exit plan as levels** — take-profit 1 at fair value (25%), take-profit 2 at fair value + 10% (half the rest), the rest on the user's trailing stop; stop-loss 15% under entry (Credit Saison ¥7,289 / ¥8,018 / stop ¥4,015 from today's price; CyberAgent ¥2,207 / ¥2,428 / ¥1,105). Nothing new to decide on logic, only the display. **B. One "fully valued" level = the bull value** (Credit Saison ¥9,433, CyberAgent ¥2,598): one number, the price at which even the optimistic case is paid for. **C. A with an earlier first step when the fair value is uncertain** (§6.2): take-profit 1 at the bear value instead (CyberAgent ¥1,727, +33%). Recommendation: A (C as a later refinement). The levels move with the fair value every day; once positions exist (5b) the stop is measured from the user's own entry. **Owner chose A, 2026-12-09; built** (CALCULATIONS §6.5a). B and C not built | 6, 8 | **Done** 2026-12-09 (option A) |
| 5aa | **Missing-field check in the snapshot** (owner, 2026-12-08, after Yahoo stopped sending `totalRevenue` overnight: revenue history went empty for every stock, 42 verdicts and fair values moved in one day, Canon WAIT → BUY). The snapshot counts, per key input (revenue, net income, operating cash flow, capex, equity, shares, EPS, analyst estimates), how many stocks have it, and warns at the top of `comparison.md` when the share drops sharply from the previous run or most stocks lack it. Thresholds: warn when a field's share falls 15 points or more since the previous run, or under 50% (CALCULATIONS §10). Possibly later the same check on the live app (a banner when a source looks broken) | — | **Done** 2026-12-09 (snapshot); live screener warning **done** 2026-12-25 (CALCULATIONS §1.2: a field under 50% once 50 stocks are in; no per-stock banner on the stock page) |
| 5ab | **Fair-value fixes from Canon, NEC, Mitsui Kinzoku and Dai Nippon Printing** (owner, 2026-12-09: "fix all"). (1) **Cyclical by ticker** where Yahoo's industry hides it: Mitsui Kinzoku (non-ferrous metals, Yahoo "Conglomerates"), fair value ¥1,342 → ¥404. Fujikura left out: cables and optical fibre, not a commodity producer. (2) **Growth on capped inputs counts as less certain** (extra 5% discount): NEC's growth 14% rested on FCF +67% and one quarter's EPS +25%, both cut to 25%. Measuring FCF growth from the average of the first two years was tried on paper and dropped: NEC and Canon still came out above 25%. (3) **At least 25% of earnings credited** when cash conversion is positive but near zero: DNP ¥10.58 → ¥1,210, NTT ¥10.74 → ¥75.79, 13 stocks lifted, no verdict changed. (4) Snapshot records cash conversion and analyst count; the analyst estimate counts as present only with ≥ 3 analysts. CALCULATIONS §5.1a, §5.2, §5.4, §6.2, §10 | — | **Done** 2026-12-09 |
| 5ac | **BUY while the price is above Buy Below** (found 2026-12-09 checking NEC). The BUY gate uses the valuation score (discount steps > 10% / 25% / 40% to fair value, with the regime and uncertainty discounts subtracted), not the Buy Below price (fair value × (0.75 − discounts)). So a stock 29% below fair value can be BUY while its card shows a lower Buy Below: ANA, NEC and Nisshin Seifun on 2026-12-09 (3 of 7 BUYs). **Owner approved 2026-12-09: BUY also needs price ≤ Buy Below** (as planned in §4 gate 3). Snapshot: ANA, NEC, Nisshin Seifun and Astellas (¥2,925 vs Buy Below ¥2,910) BUY → WAIT; 3 BUYs left (MS&AD, Credit Saison, CyberAgent). CALCULATIONS §6.4, §6.5 | 2, 3 | **Done** 2026-12-09 |
| 5ad | **Audit of the remaining BUYs and the whole Nikkei** (owner, 2026-12-09: "find gaps, inconsistencies, bugs"). Fixed: (1) **our 12-month EPS was overridden by an older annual figure** whenever they were 2× apart (25 stocks; the analysts sided with the 12 months in 18 of 22): now kept when closer to the analysts' estimate, unless that estimate is a one-off (Sapporo). Sharp and Chubu Electric WAIT → AVOID, TEPCO and Nippon Steel AVOID → WAIT. (2) **Revenue that jumps 1.5× in a year is no growth input** (MS&AD ¥6.3tn → ¥13.1tn): MS&AD BUY → WAIT. BUYs left: Credit Saison, CyberAgent. Checked, no change: Credit Saison (P/B–ROE ¥7,289, ROE 10.6% vs cost of equity 7.1%) and CyberAgent (FCF basis, growth 3.2%) both sit on the beta floor 0.8, i.e. the lowest cost of equity (7.1% today, slightly under the ~7.5% TOPIX implied in P11); banks the opposite (high measured betas, median fair value 0.50× price). Model-wide median fair value is 0.76× price (57 of 210 under half). Open, owner to decide: whether the cost of equity should be less beta-driven within financials; MS&AD's 12-month profit includes gains on selling cross-held shares (not in Yahoo's unusual items, so the one-off check misses them; insurers will keep selling until ~2030). Done 2026-12-09: the card says why a stock has no fair value (CALCULATIONS §5.9). **Low model-wide fair value, investigated 2026-12-09** (snapshot of 2026-12-09, 212 stocks with a value, median 0.77× price): the drag sits in four groups, the other 92 stocks have a median of 1.06× (fair P/E close to the market's). Cyclicals 29 stocks, median 0.36× (zero growth forever on cycle-average earnings, all investment charged, often a high beta: fair P/E ~6 vs market ~12; Shin-Etsu 0.56×, Kuraray 0.18×). Low conversion credit 33 stocks, 0.50× (earnings basis credited at conversion with the 25% floor: NTT conv 0.04 → 0.43×, Yamaha Motor 0.50×). Banks on P/B–ROE 16 stocks, 0.53× (cost of equity ~8.9% from measured betas). High beta (cost of equity ≥ 8.5%) 42 stocks, 0.86×. **Owner chose A and C (2026-12-09), done**: cyclicals grow 1% after year 10 instead of 0% (`dcf.cyclicalTerminalGrowth`), every P/B–ROE company uses beta 1.0 (`dcf.pbRoeBeta`). Snapshot: cyclicals 0.36× → 0.41×, banks 0.53× → 0.60×; Credit Saison BUY → WAIT (its beta was on the 0.8 floor), no other verdict changed; BUY left: CyberAgent. **B and D done 2026-12-10** (owner: "do all, your picks"): B = the least share of earnings credited at low cash conversion raised from 25% to **40%** (not to 50%, which would credit every company below the band the same and make the conversion cap meaningless); D = beta **capped at 1.3** (was 3). Snapshot 04:06 → 04:10 JST: no verdict changed (BUY 2, WAIT 217, AVOID 6); 44 fair values rose (31 low conversion, 13 beta cap, e.g. Yaskawa ¥644 → ¥1,365, SMC ¥14,315 → ¥23,864); model-wide median fair value 0.78× → 0.80× price. What still holds banks down: ROE is the lower of latest and 4-year average, and bank ROEs are rising | — | Fixes done 2026-12-09; A and C done 2026-12-09; B and D done 2026-12-10 |
| 5ae | **ENEOS check: debt counted twice, lens badges, exit plan over the price** (owner, 2026-12-31, after asking whether ENEOS's fair value of ¥526 was right and whether the investor cards had lost their verdicts; "fix all"). (1) **Debt no longer subtracted from the cash-flow DCF.** The cash flows (net income × conversion, or free cash flow, which is after interest) are the shareholders' and are discounted at the cost of equity (§5.3 of CALCULATIONS), so subtracting net debt as well counted the debt twice: ENEOS ¥1,127 a share before the subtraction, ¥526 after it. Now nothing is subtracted and net cash is added when cash exceeds debt (`netDebtForValue`); the earnings basis is unchanged; the no-value reason `debt-exceeds-value` is gone. The details are Claude's pick under "fix all", **owner to confirm**; the textbook alternative, enterprise value (cash flow before interest at a WACC, minus net debt), needs interest and tax figures per company and is not built. Snapshot 2026-12-31 with the database (saved annual reports): 52 fair values changed, all companies with more debt than cash (48 rose, 4 got a value: Honda, Resonac, JFE, Nippon Steel, each below its price; none fell); **INPEX and Shionogi WAIT → BUY** (BUY 4 → 6, none lost); NTN ¥686 → ¥936 now gets the too-good warning; ENEOS ¥672 → ¥1,272 stays WAIT (price ¥1,264; ¥526 → ¥1,127 on Yahoo's figures alone, the ¥526 asked about). (2) **Investor lens cards show their own BUY / WAIT / AVOID and "N of M checks" again**: lost by accident with the two-column layout (#38, 2026-12-13); the engine kept computing them. (3) **Exit plan only while the price is under take-profit 1**: at or over it a note says the plan doesn't fit a buy at today's price, instead of levels marked "reached". CALCULATIONS §5.1a, §5.4, §5.9, §6.5a, §7.2, §7.3 | — | **Done** 2026-12-31 |
| 5af | **Engine version for rules changed in code** (owner, 2026-12-31, before the first counted cohort on 2027-01-04). The engine version was a hash of the numbers in `params.ts` only, so a rule changed in code, such as the debt fix of 5ae, kept the old version, and the track record (§10.5) would have judged cohorts under different rules as one; `app_version`, meant for the commit, was never filled. Now the parameters carry `rulesVersion` (`2026-12-31`), set with every change that can alter a verdict, and each version saves the commit it first ran on. No verdict changes. CALCULATIONS §8 | 7 | **Done** 2026-12-31 |
| 5ag | **JGB yield when the Ministry's file has none** (owner, 2026-12-31: "yes add the yield fix on this branch", before the first counted cohort on 2027-01-04). The Japanese risk-free rate is the Ministry of Finance's 10-year JGB yield; when its file didn't load within 8 s, or had no row on or before the last Tokyo close (it holds the current month only, so early on a month's first business day, the cohort day, it can be empty), the DCF fell back to the fixed 2.9% (`dcf.riskFreeRateJp`). A partial snapshot of 2026-12-31 that couldn't read the file turned Toyota BUY → WAIT (cost of equity 7.35% → 7.49%, fair value ¥5,590 → ¥5,479) while the day's yield was 2.765%. Now every read saves the file's days (table `market_values`) and the last saved day stands in; the 2.9% only with no saved day and no database (the live site has no database yet). The snapshot report and the cohort run state the yield used and its day. `rulesVersion` 2026-12-31b. No verdict changes while the file loads. CALCULATIONS §1.1, §10, §12 | 1, 7 | **Done** 2026-12-31 |
| 6 | Backtest harness, price-only signals first; judge by basket vs TOPIX and drawdown, hit rate as context only | 8 | **Price-only built** 2026-12-10 (`npm run backtest`, CALCULATIONS §13): same rules as the track record over today's Nikkei 225, 50 cohorts. Falling stocks lag ~1.5–2 pts/yr (warning kept, no gate); the −15% stop cost ~7 pts over 12 months (partly survivorship bias); stop variants compared 2026-12-10 (CALCULATIONS §13.1): −20% on weekly closes +0.8% vs TOPIX at 12 months, −15% daily −4.4%, no stop +3.1%, worst drawdown about the same. **Owner decided 2026-12-10: −20% on weekly closes** for the app and the track record (before its first counted cohort). Fundamental backtest waits for point-in-time data (step 9) |
| 7 | Quality / Value / Expectations split + gates 0–3 behind a flag | 3, 4 | **Built, off** 2026-12-10 (`split.enabled: false`, CALCULATIONS §6.8): Expectations score, display overall 0.4·Q + 0.4·V + 0.2·(10 − E), gates 0, 1, 1b added (2, 3, 6 existed), `verdict.caps[]`. Compare with `SNAPSHOT_SPLIT=1 npm run snapshot` → `split-comparison.md`; **owner to decide whether to turn it on**. First comparison 2026-12-10: AVOID 6 → 41 (35 WAIT → AVOID, all gate 1; 19 only on revenue down > 5%, mostly cyclicals with good quality, e.g. INPEX, Lasertec, MHI). **Owner approved 2026-12-10 ("go")**: gate 1 → AVOID only for the D/E hard fail and for an ROE hard fail confirmed by the five-year median ROE (< 3%); a one-year ROE, revenue or shareholder-return hard fail → at most WAIT (gate 1b). Rerun: AVOID 6 → 9 (Takeda, Rakuten, Aeon; Aeon's D/E includes its bank arm, to check). Expectations ≥ 8 for 71 stocks, so gate 5 needs a higher threshold or a narrower score. Gate 5 (Expectations cap) left for step 8. **Third comparison 2026-12-25** (CALCULATIONS §6.8): 2 changes (Rakuten, Aeon WAIT → AVOID; Aeon's D/E includes its bank arm); 79 stocks with Expectations ≥ 8. **Owner decided 2026-12-25: stays off until step 8** (gate 5 and its threshold). Gate 5 thresholds tried 2026-12-25 (CALCULATIONS §6.8 point 8): ≥ 8 / 8.5 / 9 / 9.5 reach 79 / 11 / 11 / 5 stocks and cap **none** of the 6 BUYs (Expectations 1–4). **Financial arms 2026-12-25** (CALCULATIONS §6.8 point 9): a D/E hard fail for a company with a consolidated bank or card arm (`FINANCIAL_ARMS`: Aeon, Rakuten) is gate 1b, not gate 1, so Aeon's false alarm is gone; with the database connected Rakuten stays AVOID on its confirmed low ROE. **Fourth comparison 2026-12-25** (CALCULATIONS §6.8 point 11, gates 4 and 5 in): 2 changes, Takeda and Rakuten WAIT → AVOID, both on a low ROE the five-year record confirms; Aeon no longer changes; gate 5 caps no BUY |
| 8 | Gates 4–7 (overheating, reward-to-risk), position layer with exit plan, portfolio layer | 4, 5, 6, 8 | Planned. **Gate 5 built 2026-12-25 behind `split.enabled`** (Expectations ≥ 8.5 → at most WAIT, `split.expectationsCap`; threshold proposed by Claude, owner to confirm; CALCULATIONS §6.8). **Gate 4, risk-off half, built 2026-12-25** behind `split.enabled`: in risk-off a BUY needs Quality ≥ 7.0 (`split.riskOffQualityMin`, from `quality.strong` in §6; owner to confirm); it would cap 4 of today's 6 split BUYs in a risk-off market (CALCULATIONS §6.8 point 10). The margin-risk half waits for §13. Verdict log columns for the split model (`score_quality`, `score_expectations`, `caps_json`) added 2026-12-25, so turning it on needs no schema change. Gate 6 (reward-to-risk) existed; gates 4 (overheating) and 7, the position and portfolio layers remain |
| 9 | Point-in-time Japanese fundamentals (J-Quants or other) and the fundamental backtest; data plan in §10.5: **EDINET first** (owner, 2026-11-30), J-Quants for the backtest | — | J-Quants: owner decision later |

### 10.4 Owner decisions (2026-10-25)
1. **Approved:** P11–P14 (§10.2) and the plan (§10.3). Docs first; source code follows step by step.
2. **Approved:** exit plan keeps two take-profit steps (fair value: 25%; fair value + 10%: half of the rest); the third step is replaced by the user's trailing stop, so the last part can keep running.
3. **Approved:** reward-to-risk bar for BUY is **2 : 1**, measured against the bear-case value and against the stop (§3 gate 6).
4. **Approved in principle:** SQLite for the verdict log; details decided when step 5 starts.

### 10.5 Modern practice review (owner decisions, 2026-11-30)

**Why:** Housel (*The Psychology of Money*) and most of the industry agree that Graham's principles still hold (margin of safety, Mr. Market, investing vs speculating, temperament), but his formulas and thresholds were set for the 1940s–70s markets. Graham himself later favoured simple rules applied to a group of stocks over deep single-stock analysis, judged against an index. Buffett moved to "a wonderful company at a fair price"; quant funds use value as one factor among several (quality, momentum), measured with more than book value.

**Where KabuCheck already stands:** fair value comes from cash flow / earnings (P/B–ROE only for banks); the Graham Number only feeds the Graham lens card and the lens-agreement count, not the score or the fair value. Graham's intrinsic-value formula (EPS × (8.5 + 2g) × 4.4 ÷ Y) was defined but unused and was **deleted** (2026-11-30). Quality gate (§10.3 step 5d), falling-knife warning (5c), margin of safety, 2 : 1 reward-to-risk, reverse DCF (§11) and the verdict log are built.

**Decisions:**
1. **Track record against TOPIX comes first** among these items, **after 5b (portfolio, rules, alerts) and 5c (falling knife, risk)**, which stay first (owner, 2026-11-30): it is the one feature that tells whether everything else works. Its rules are fixed up front (below), before any data is collected.
2. **No smaller discount for "great businesses"** (Quality Compounder) until the backtest supports it. With 4 years of Yahoo data, "great" can just mean a good recent cycle.
3. **Momentum stays a warning** (falling-knife note), not a gate, until the backtest proves it.
4. **Book value as a Japan signal:** P/B below 1 is a possible catalyst in Japan because the TSE asks such companies to fix it (March 2023 request on cost of capital and share price). It may be added as a value signal for Japanese stocks, not only for banks.
5. **Durability check** (stability of ROE, margins and revenue growth over 5–10 years) needs more history than Yahoo gives → data plan below.

**Priority order:**

| # | Item | Depends on |
|---|---|---|
| 1 | Track record vs TOPIX: monthly screener BUY list logged and judged by the rules below; basket view in the screener (the 10–15 stocks that pass, equal weight). **Built 2026-12-10** (CALCULATIONS §12): `npm run cohort` on the first trading day, the Track record page (`/track-record`, local only) or `npm run track-record` for the results; first counted cohort due **2027-01-04**; pilot cohort 2026-12-10 (not counted). Owner chose the forward test over a rough past-data test (2026-12-10). Basket view in the screener built 2026-12-10 (equal-weight BUY list above the results). Not built: a scheduled monthly run (it is run by hand, like the snapshot) | Verdict log (built) |
| 2 | Separate Quality / Value / Expectations scores, momentum as context (§10.3 step 7) | — |
| 3 | Wider value measures: FCF yield, EV/EBIT, P/E vs the stock's own 5-year history and its sector; P/B < 1 as a Japan signal. **Built 2026-12-25, display only** (CALCULATIONS §7.4): FCF yield, EV / operating profit, usual P/E over 4 year ends and today's P/E against it, P/B under 1 note for Tokyo stocks; P/E vs sector left to the sector bands. None enters a score until backtested | — |
| 4 | Durability check (5–10 years) | EDINET or J-Quants. **Built 2026-12-10** (owner: "go" on the pick; thresholds are Claude's pick, owner to review): 5 years from the annual report's 経営指標等 table (CALCULATIONS §2.3.2). Net loss in **2 or more of 5 years → at most WAIT**; one loss year passes (a single bad year, e.g. an impairment, is not a broken business); negative operating cash flow and median ROE shown, not judged (deposits and inventory swing them). The same 5 years feed the cyclical average (5r). 10 years would need older reports: open |
| 5 | Backtest a momentum gate and a quality discount; adopt only what passes the rules below | Backtest harness (§10.3 step 6), point-in-time data |

**TOPIX test rules (fixed 2026-11-30, before any data):**
- **Signal:** on the first trading day of each month the screener runs over its fixed universe (the Nikkei list, saved with each run) and every BUY is logged with its engine version. That month's BUYs form one **cohort**. BUYs from single-stock pages are logged too but reported separately, since they reflect which stocks the owner chose to look at.
- **Entry:** the next trading day's close after the run (no look-ahead).
- **Weight:** equal weight per BUY within a cohort.
- **Holding periods:** **6 months and 12 months**, both always reported.
- **Stops included:** a **−20% stop** from the entry close (the same stop as the 2 : 1 gate), checked on **weekly** closes (the last trading day of each week). *Dated change 2026-12-10 (owner), before the first counted cohort (due 2027-01-04) and before any forward result: was −15% on daily closes; changed after the price-only backtest showed the daily −15% stop selling 37% of positions within a year, most of which recovered (CALCULATIONS §13.1). The pilot cohort is re-judged under the new rule; it is not counted either way.* A stock that hits it is sold at that close and its money stays in cash (0%) until the period ends. It stays in the results; nothing is removed. A no-stop version is always reported as a secondary view. Take-profit steps are not applied in this test (the exit plan gets its own test later).
- **Prices and benchmark:** dividend- and split-adjusted closes for stocks; TOPIX **total return** over the same dates (proxy: adjusted close of a TOPIX ETF such as 1306.T), so both sides include dividends.
- **Costs and tax:** 0.1% per trade per side; no tax (NISA).
- **Delistings and takeovers:** counted at the last traded or tender-offer price, never dropped.
- **Months with no BUY:** no cohort; the number of empty months is reported.
- **Measures:** primary = cohort return minus TOPIX return, averaged over cohorts, at 6 and at 12 months. Also the basket's worst drawdown and the share of cohorts that beat TOPIX. Per-stock hit rate is context only.
- **When to judge:** no conclusion before **12 cohorts** have finished their 12-month hold and there are at least **30 BUYs**; earlier results are shown as preliminary. "Works" means the basket beats TOPIX after costs at **both** 6 and 12 months, stops included.
- **Changing rules:** results are reported per engine version. An engine rule change is a new version, judged only on cohorts after its start date. A rule changed in code counts like a changed parameter: `rulesVersion` in `params.ts` is part of the engine version and is set to the day of every change that can alter a verdict (since 2026-12-31). These test rules change only by a dated entry here, written before looking at new results; results under the old rules are still reported.

**Data plan (Japan):**

| Source | What it gives | Cost and terms | Use |
|---|---|---|---|
| Yahoo Finance (today) | Prices, ~4 years of statements, analyst estimates | Free, **unofficial**, not licensed for commercial use | Current app; must be replaced before a paid launch |
| **EDINET** (FSA) | Annual securities reports (有価証券報告書) as XBRL, about 10 years back | Free official API (registration for a key); needs XBRL parsing | Durability check (5–10 years); cross-check Yahoo's statement rows (e.g. Takeda's self-contradicting row, §10.3 step 5h) |
| **J-Quants** (JPX) | Official adjusted prices; financial statement summaries with announcement dates (point-in-time) | Paid plans for longer history; commercial use needs JPX's terms (to confirm before a launch) | Backtest without look-ahead; licensed data for a paid launch |

**Decided (owner, 2026-11-30): EDINET first** (free, covers the durability check). J-Quants later, when the backtest starts or before any paid launch.

---

## 11. Market expectations and AI research (owner decisions, 2026-11-23)

**Why:** the model only sees past numbers and two years of analyst estimates. Things like a patent expiry (Astellas: Xtandi) are invisible to it, while the market prices them. The owner wants the app to consider such information **without hardcoding it**, by reading news and filings.

**Decisions (owner, 2026-11-23):**
1. Reverse DCF measures how far the market's expectations differ from the model's (CALCULATIONS §5.8, §6.4).
2. Claude researches company events with web search; every event needs a retrieved source; the **engine** turns events into numbers by fixed, documented rules (CALCULATIONS §9). The AI never decides the verdict.
3. Model: Claude Opus 5.5.
4. Research on the stock page (cached 7 days); the screener uses saved research only.
5. Cost protection: prepaid credits without auto-reload and a Console spend limit (owner sets up), plus the app's own budget guard (daily/monthly spend, daily calls) and per-call limits (5 searches, capped answer length). Key only in `.env.local`, only server-side.
6. Built and tested with simulated API responses; the owner adds the API key last.

**Status:** built 2026-11-23 (reverse DCF, expectations check, research, event rules, budget guard, cache, verdict log connected, Known events card). Live research not yet run (no key).

**Open / later:** measure real cost on 3–5 stocks once the key is in; consider Japanese-source quality; a scheduled refresh after earnings; per-company P/E history (§9.2 idea 2); analyst revision signals.

---

## 12. Member settings and custom formulas (owner decision, 2026-12-25, #11)

**Why:** 01 Requirements §3-8 lets members tune the verdict. Every result must still be explainable on How it works, and no member setting may weaken the checks that stop a bad BUY.

**Decision (owner, 2026-12-25):** weights, and gate values that are stricter than the default only, first, with accounts (phase 2); rule-style formulas after that (phase 3); no free-form expressions.

**Phase 2: weights and gates.** A member's changes override `DEFAULT_ENGINE_PARAMS` through the existing `engineParams` argument of `analyzeStock`; nothing else in the engine changes.

| Setting | Param | Default | Allowed |
|---|---|---|---|
| Six weights (valuation, financials, health, technical, macro, news) | `weights.*` | 35 / 20 / 20 / 12 / 7 / 6% | Each 0–50%, adding up to 100% |
| BUY: quality at least | `verdict.gates.qualityMin` | 5.5 | 5.5–8 |
| BUY: valuation at least | `verdict.gates.valueBuyMin` | 8 | 8–10 |
| BUY: reward-to-risk at least | `verdict.minRewardToRisk` | 2 | 2–4 |
| AVOID: quality under | `verdict.gates.weakQualityMax` | 3 | 3–4, and at least 1 below the BUY quality |

**Gates only get stricter (owner, 2026-12-25).** Every allowed range starts at the default, so a member can raise a bar but never lower it. A member's settings can therefore move a verdict only down: a default BUY can become WAIT, and a default WAIT can become AVOID (with a higher AVOID quality), but a default WAIT never becomes BUY and a default AVOID never becomes WAIT or BUY. The weights don't break this: the verdict is decided by the gates (quality = average of financials and health, the valuation score, the fair value, reward-to-risk, `verdictEngine.ts`), not by the weighted overall, so weights change only the overall score and the confidence shown.

Not changeable by members: the data-warning block (5u, 5v), the need for a fair value to BUY, the durability cap, the Japan gates, fair-value methods, the stop-loss and the exit plan.

**Phase 3: rule-style formulas.** Each formula is *metric, operator, value, points*: a metric from a fixed list of the engine's own figures (e.g. dividend yield, D/E, ROE, P/E), an operator `≥ ≤ > <` or `between`, and −2 to +2 points. At most 5 per member (01 §3-11). The points add up to a bonus capped at ±2, added to the 0–10 overall score after the weighted average and clipped to 0–10. **The gates read the scores before the bonus**, so a formula can never create or block a BUY or an AVOID. It only moves the score shown and the ranking. A formula whose metric is missing scores 0 and is listed on the card. No free-form expressions.

**Showing it:** a verdict under a member's settings is labelled as theirs and lists each setting that differs from the default. Each formula shows as one line ("your rule: dividend yield ≥ 3% +1"). KabuCheck's default verdict is shown next to it (FIEA: these are the member's own rules). The verdict log saves the settings used. The screener's saved scan and the TOPIX track record always use the defaults.

**Tables:** `user_settings` (member, changed values as JSON, updated at) in phase 2; `user_formulas` (member, metric, operator, value, points, enabled) in phase 3. Both go into DATABASE.md when built.

**Status:** decided, not built (needs accounts, #32).

---

## 13. Margin risk layer (planned, not built; moved from the archive 2026-12-25)

From `archive/docs_MASTER_PARAMETERS.md` module 6 (owner approved the move, 2026-12-25). The "margin risk" item in the market layer (§2) means this: a **market-wide** signal, above single stocks, that leveraged retail debt has built up enough for forced selling to cascade. It would cap verdicts, never raise them, and the app would phrase it as a risk level (FIEA).

**Why (the KOSPI 2026 episode, figures checked by web search 2026-12-25):** the KOSPI roughly doubled in the first half of 2026 on Samsung Electronics and SK Hynix, which together are more than half of the index. Margin loans passed ₩38 trillion in early June and peaked near ₩38.5 trillion in late June (KOFIA, as reported). Full circuit breakers fired on 8 and 10 June, and a sidecar on 5 June. The Bank of Korea raised its rate 0.25 points to 2.75% on 16 July, its first hike since January 2023. Margin debt had fallen to about ₩34–35 trillion by mid-July. Goldman Sachs estimated (as reported) that more than 1.2 million leveraged retail accounts got margin calls by 13 July, 320,000–360,000 of them liquidated. On 28 July the index fell more than 10% ("Black Tuesday"), with a sidecar and a 20-minute circuit breaker. **Not supported by any source found, so dropped:** "₩60 trillion before the crash" (contradicts the ₩38.5 trillion peak), a forced-liquidation ratio of 2.1% → 10.2%, and "35 sidecars and 7 circuit breakers by late June". The sources are news reports and blogs, not KOFIA or KRX primary data.

**Signals and thresholds (first guesses from the archive, to be backtested before use):**

| Signal | Warning | Data |
|---|---|---|
| Market-wide margin loans, growth over 90 days | above 20% | KRX / KOFIA (Korea), JPX 信用取引残高 (Japan, weekly), FINRA (US, monthly) |
| Forced-liquidation ratio (forced sales ÷ margin outstanding) | above 3% elevated, above 7% critical | KRX daily; no direct JPX equivalent |
| Leveraged-ETF share of daily volume | above 15% | exchange volume feeds |
| Margin debt in the top 4 stocks | above 50% of the market's | exchange margin data by issue |
| One stock's margin debt vs its free float | above 5% | JPX 銘柄別信用残 (Japan), FINRA Reg T (US) |
| Central bank | first hike of a hiking cycle | BOJ, Fed, BoK |

**Score (archive draft):** 0–10, starting at 5; +3 when forced liquidations are under 2% and margin growth under 10% in 90 days; −2 for forced liquidations of 3–7%, −4 above 7%; −2 for margin growth above 20% in 90 days; −1 during a hiking cycle; −1 when leveraged ETFs exceed 15% of volume. **Caps:** score under 3 → every BUY at most WAIT; the archive's "under 2 → every BUY and WAIT to AVOID" is **not** adopted, because AVOID is a judgement on the business, never on price or the market (§8.2).

**Open before building:** Japan and the US have no daily forced-liquidation series like Korea's, so the score needs a Japan version (below); thresholds need a backtest (§10.5 rules); placement is the market layer, next to the macro regime (§3.3 of CALCULATIONS).

### 13.1 Japan version (research 2026-12-25, Claude; proposal, not approved)

**Data (checked by web search 2026-12-25):**

| Source | What | When | Access |
|---|---|---|---|
| JPX 信用取引残高等 ([margin statistics](https://www.jpx.co.jp/markets/statistics-equities/margin/05.html)) | Market-wide margin buying and selling balances, Tokyo + Nagoya (二市場), customers and proprietary, in shares and yen | Weekly, as of Friday, published the 2nd business day (usually Tuesday) about 16:00 JST | Free, PDF |
| JPX 銘柄別信用取引週末残高 | The same per stock | Weekly; JPX announced daily publication for all stocks, with yen amounts, from **2026-09-28** ([notice](https://www.jpx.co.jp/corporate/news/news-releases/6020/20250822-01.html)); not yet confirmed that it started | Free, PDF (Excel announced with the daily change) |
| J-Quants API `/v2/markets/margin-interest` ([spec](https://jpx-jquants.com/en/spec/mkt-margin-int)) | Per-stock margin balances, daily since 2026-09-28 (was weekly) | Daily | Margin data appears to be in the **Light plan (¥1,650 a month)**, not the free plan (which also has a 12-week delay); to confirm |
| 信用評価損益率 (margin buyers' unrealised gain or loss on their positions) | Market-wide, Tokyo + Nagoya | Weekly | **Not a JPX statistic**: brokers compute and publish it ([Matsui](https://www.matsui.co.jp/market/stock/netstock-info/rate/)); we can't calculate it from balances alone |
| JPX margin restrictions (日々公表銘柄, 増担保規制) | Stocks the exchange flags for heavy margin use, or for which it raises the margin deposit | Daily notices | Free; a direct per-stock risk flag |

**Draft signals** (Claude's first guesses, every threshold to be backtested before use):

1. **Market: margin buying growth.** Yen margin buying balance (二市場) up more than 20% over 13 weeks (the 90 days of §13's table) → warning. Weekly JPX PDF.
2. **Market: buyers already deep in loss.** Brokers read a 信用評価損益率 near 0% as froth and −20% as a bottom (selling exhausted); margin calls start somewhere between −10% (Nomura) and −20% (Matsui), depending on the broker's deposit rules. A cascade risk is a high balance with the ratio falling fast: down more than 8 points in 4 weeks while the balance is still near its high. Needs a broker's series, so it waits on a source we may use.
3. **Stock: margin buying vs free float** above 5% (§13's table), and the stock's own buy-to-sell ratio (信用倍率). Per-stock JPX data.
4. **Stock: exchange flag.** On JPX's daily-publication or higher-deposit list → a "margin risk" note on the card. Free, daily, no threshold to tune: the simplest first step.

**Proposed order:** (a) the exchange flag as a display-only note (no backtest needed, it is the exchange's own judgement); (b) market-wide margin growth from the weekly PDF, display only, with history collected from the PDFs for a backtest; (c) a cap on BUYs only after (b) passes the §10.5 rules. Signal 2 only if a usable series is found.

**Where the lists are** (checked 2026-12-25): JPX publishes both as plain HTML tables, [日々公表銘柄](https://www.jpx.co.jp/markets/equities/margin-daily/index.html) (name, code, date designated; ※ when a restriction also applies) and [信用取引に関する規制](https://www.jpx.co.jp/markets/equities/margin-reg/index.html) (name, code, date, the measure, e.g. margin deposit at least 50%, 20% in cash, and the criterion). On 2026-12-25 they held 22 and 5 stocks, all small caps, none in the Nikkei 225. The market-wide history is also on the site as Excel (`mtcurrent_hist.xlsx`).

**Blocked by JPX's terms of use** ([サイトのご利用上の注意](https://www.jpx.co.jp/term-of-use/index.html), read 2026-12-25): without JPX's permission, the site's information may not be reused or redistributed for any purpose, paid or free, including data collection for commercial use. So steps (a) and (b) can't read jpx.co.jp: they need JPX's permission or a licensed source. J-Quants is JPX's own data service, but whether its terms allow showing the figures in a public app must be checked before it is used. **Not built.**

**Related, found in the same terms:** TOPIX and the other JPX indices are JPX Market Innovation & Research's property; showing them on a website ("ホームページ等に掲載") may need a license fee, while using them yourself as a market indicator needs none. The app shows TOPIX on Home (markets card) and uses 1306.T and TOPIX in the track record and the comparisons. The Nikkei 225 is Nikkei Inc.'s, with its own rights. To check before the site goes public (owner, with JPX and Nikkei if needed).

**Owner decisions needed:** whether to ask JPX for permission or use a licensed source (J-Quants Light, ¥1,650 a month, terms to check for display in the app); whether step (a) is wanted on the card; how to handle the TOPIX and Nikkei 225 display rights.

## 14. Not planned

- **Portfolio builder** (`archive/docs_MASTER_PARAMETERS.md` module 4, from a BlackRock-style prompt: asset allocation, ETF and fund picks, rebalancing, glide paths, 401k and IRA accounts). Dropped 2026-12-25 (owner): naming funds and an allocation for a person is investment advice, which the app avoids (FIEA, 01 Requirements); the app judges single stocks and states risk against the user's own rules. The parts that fit already exist as the user's own limits (§10.3 step 5c: per stock, per sector, risk per position).

## 15. Security and launch: open owner decisions (2026-12-26)

**Why:** a review of the whole app on 2026-12-25 (security, error handling, logic, tests) listed what had to change before more people use the site. What code could change was built on 2026-12-26 and is described as built: limits, headers and request checks (CALCULATIONS §1.2–§1.4), numbers that aren't finite (§6.4b), the AI summary's caps and wording check (§7.5), research usage and its budget (§9), the portfolio checks and the weekly stop (§11), accounts (§14), and the database settings ([DATABASE.md §5](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md)). What is left needs the owner: a choice, a setting outside the code, or both. None of it changes a verdict until it is decided.

1. **How much evidence a research event needs before it lowers a fair value** (#79; §11, CALCULATIONS §9). Today one source is enough: an event whose page the search really retrieved and that passes the fixed rules (negative, sized, likely, near enough, not already in the analysts' estimates) lowers the fair value and can change the verdict. One page can be wrong or out of date. Options: **A.** keep one retrieved source (today); **B.** two sources on different sites before an event may lower a fair value; with one, the Known events card shows the event without changing the number; **C.** the owner confirms each event before it counts (fits a personal tool, not a public site). Recommendation: B. Live research has not run yet (no key), so nothing on the site depends on it today.
2. **Before accounts go live** (#77; `ACCOUNTS_ENABLED` on in production, CALCULATIONS §14):
   - an email service: in production no link is written to the log, so without one nobody can confirm an address or reset a password;
   - `BETTER_AUTH_SECRET` (32 or more random characters) and an `https://` `BETTER_AUTH_URL` set in Vercel; sign-in stays off in production without them (CALCULATIONS §14);
   - the invite codes in `SIGNUP_INVITE_CODES`, or `REGISTRATION_OPEN=true` (without either nobody can sign up in production). The log-in lock (5 wrong passwords → 15 minutes) and the invite code from 01 Requirements §6 were built on 2026-12-26 (CALCULATIONS §14);
   - the CAPTCHA (§6): which service; it needs its own keys and an entry in the security headers (CALCULATIONS §1.4);
   - Neon set up and the local data pushed (DATABASE.md §5).
3. **A rate limit across every server instance** (#73): the app's own limits count per instance (CALCULATIONS §1.4). A rate-limit rule in Vercel's Firewall on `/api/stock` and `/api/screener`, per visitor address, is the hard cap; suggested at the app's own limits (30 a minute, 3 new scans an hour).
4. **Dependency alerts** (#74): turn on Dependabot alerts and Dependabot security updates in the GitHub repository settings. `.github/dependabot.yml` only proposes version updates, once a week; CI already fails on a high or critical advisory in the app's own packages.
5. **Switch for live scans** (#76): `SCREENER_SOURCE=saved` in Vercel turns Run a new scan off and leaves the saved scan (CALCULATIONS §1.2), if Yahoo starts refusing the scans or they slow the site.
6. **The AI summary on the live site** (#75; CALCULATIONS §7.5): it runs only when `ANTHROPIC_API_KEY` is set in Vercel. The key also turns on live research (`RESEARCH_ENABLED` is on by default), which can lower fair values, so keep `RESEARCH_ENABLED=false` until item 1 is decided. Its caps (300 calls and US$0.50 a day, research separate) are `NARRATIVE_*` settings; a spend limit on the key in the Claude Console stays the outer lock (§11 decision 5).
7. **A narrower database login for the app** (optional, #78): the app applies the schema when it starts, so its login must own the tables. With `DATABASE_SCHEMA_ON_START=false` it skips that, the owner runs `npm run db:schema` with the owner login after each schema change, and the app's own login needs only to read and write rows (DATABASE.md §5). Worth doing once members' data is in the database.
8. **Data terms** (#80), together with the JPX and Nikkei questions in §13: prices and figures come from Yahoo Finance's unofficial API, and the saved data in `data/demo/` is public in this repository and on the site. Fine for a personal tool; to settle before charging or growing: a licensed source (J-Quants, §13) or permission, and whether `data/demo/` stays public.
9. **Alerts on time** (§10.3 step 5b, options B and C): the weekly stop is now read from each finished week's close when the check runs, so a weekend without a visit no longer skips a week (CALCULATIONS §11); the alert still appears only when the portfolio page is opened, and can come days late. A scheduled run with a notification would make it timely; revisit with accounts.
10. **Being told about errors** (CALCULATIONS §1.4): errors in visitors' browsers now reach the server log, where Vercel's logs show them, but nobody is told when they happen. Options: a Vercel log drain with an alert, or an error service such as Sentry (an entry in the security headers, personal data cut as now).

**Owner decisions needed:** 1 (A, B or C); 2 before accounts go live; 3 to 6 are settings, no code; 7 optional; 8 together with §13; 9 and 10 later. Items 1 to 8 are tickets #73 to #80 (2026-12-26).
