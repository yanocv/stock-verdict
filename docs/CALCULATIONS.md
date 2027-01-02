# How KabuCheck calculates everything

> **What this is:** the as-built maths, step by step, with the file for each part. When the engine changes, this file changes in the same edit.
> **Not this file:** plans and proposals live in [ENGINE_SPEC.md](ENGINE_SPEC.md). Numbers marked *(param)* live in [`src/lib/scoring/params.ts`](../src/lib/scoring/params.ts); all of them are first guesses until the backtest validates them.
> Last updated: 2026-10-25.

---

## 1. Pipeline at a glance

One ticker goes through these steps (full analysis: [`src/app/api/stock/[ticker]/route.ts`](../src/app/api/stock/%5Bticker%5D/route.ts)):

1. **Fetch** stock data, 4–5 years of statements, 5 years of daily prices, news and market data (§2).
2. **Market**: macro score and market regime (§3).
3. **Technicals** from price history (§4).
4. **Fair value**: DCF on free cash flow or earnings, or P/B–ROE for financials, then a sanity cap (§5).
5. **Verdict**: six sub-scores → weighted overall → BUY / WAIT / AVOID, confidence, entry price, reasons (§6).
6. **Side panels** that don't change the verdict: Japan 6-gate filter, Buffett / Graham / Lynch lenses, AI summary (§7).

The **screener** ([`src/app/api/screener/route.ts`](../src/app/api/screener/route.ts)) runs **the same analysis as the stock page**: both call `analyzeStock` ([`src/lib/analysis/analyzeStock.ts`](../src/lib/analysis/analyzeStock.ts)), with the same data (quote, statements, 5 years of prices, news), corrections, fair value, verdict, lenses and Japan filter (since 2026-12-03; before, the screener skipped news and price history). The only difference: the screener never starts AI research, it reads saved research (§9). It scans a **fixed list: the full Nikkei 225** (`NIKKEI_UNIVERSE` in [`src/lib/screener/nikkeiUniverse.ts`](../src/lib/screener/nikkeiUniverse.ts), since 2026-12-03; before, 31 large members) in list order, 3 at a time with a 0.45 s pause between batches; a stock whose data fetch fails is retried once after 2 s. Nothing is random. The list comes from Wikipedia ("as of April 2026"; Nikkei's site refuses automated downloads), every code checked against Yahoo; it must be updated after Nikkei's April and October reviews. A scan makes about 900 Yahoo requests (4 per stock) and no paid API calls.

Tickers: one rule for the whole app, normalised and checked before any outside call (§1.3).

### 1.1 Decision price: the last finished close (since 2026-12-10)

The verdict is judged on the **last finished close**, not the live price, so it is the same all day and the same if you run it again (owner choice 2026-12-10, instead of a hysteresis band; ENGINE_SPEC §5). `decisionPriceFor` in [`analyzeStock.ts`](../src/lib/analysis/analyzeStock.ts):

1. Daily bars are cut to **finished sessions** (`finishedBars` in [`markets/marketClose.ts`](../src/lib/markets/marketClose.ts)): today's bar counts only after the close (Tokyo 15:30 JST, New York 16:00 New York time, weekdays).
2. **Decision price** = the close of the last finished bar. If there is no price history, the live price is used instead (`decisionPrice.live = true`).
   Price history: 5 years of daily bars from Yahoo's `chart` call; bars without a close are dropped (since 2026-12-11: before, the `historical` call was used, and it throws when any bar has empty values, which Yahoo sent for some US stocks, e.g. AAPL on 2026-12-11; those stocks then had no price history at all: no chart, technicals on the fallback, live price instead of the last close).
3. Everything that depends on price uses it: P/E, P/B, margin of safety, Buy Below check, reward-to-risk, stop and exit levels (§6), technicals (§4, from finished bars only) and the index trends of the market regime (§3: S&P 500 cut at the New York close, Nikkei 225 at the Tokyo close).
4. The live price is **display only**: the price at the top of the card. Under the 52-week range the card says which close the verdict was judged on.
5. The verdict log (§8: `price`, `data_as_of`), the snapshot (§10) and the track-record cohorts (§12, signal price) store the decision price.
6. **Market inputs at the last close too** (since 2026-12-10, `fetchMacroData` in [`services/macroService.ts`](../src/lib/services/macroService.ts)). Before, VIX, the US 10-year yield and USD/JPY were live quotes, and their moves during the day changed verdicts (snapshot 2026-12-10: ANA, Toyota and Fujikura were BUY at 14:00 JST and WAIT at 19:00 with no rule change). Now:
   - VIX, S&P 500 and the US 10-year yield: the close of the last finished New York session (daily bars, which Yahoo dates at the session's open, count once the session has closed);
   - USD/JPY, oil (WTI) and gold trade around the clock: the last **hourly** bar finished by the last New York close (16:00 ET);
   - Nikkei 225 level: the last Tokyo close;
   - JGB 10-year yield (Ministry of Finance, one value per day): the row dated on or before the last Tokyo close, so a rate published before 15:30 waits for the close. **The last saved day when the file has none** (since 2026-12-31, `jgbTenYear`): every read saves the file's days in the database (table `market_values`, series `jgb10y`; a day already saved with the same value is not written again, and nobody waits for the save). When the file doesn't load within 8 s, or has no row on or before that close (it holds the current month only, so early on a month's first business day, the day the TOPIX cohort is logged (§12), it can be empty), the latest saved day on or before the close is used; with no saved day and no database, the fixed 2.9% *(param `dcf.riskFreeRateJp`)*. The database is waited for only in that case. Before, any failure went straight to the 2.9%: in a partial snapshot of 2026-12-31 the file didn't load, Toyota's cost of equity went 7.35% → 7.49%, its fair value ¥5,590 → ¥5,479 and its verdict BUY → WAIT for that run only. The day used is `macroData.jgbTenYearYieldDate`; the snapshot report (§10) and the cohort run (§12) state the yield and its day;
   - index trends of the market regime: finished daily closes (unchanged).
   `valueAtClose` picks the value. A symbol whose history can't be read falls back to its live quote. The macro card says which New York close the values are from (`macroData.asOf`).

Effect: during Tokyo trading hours a Japanese stock is judged on yesterday's close and the previous New York close; a US stock on the last New York close. Market inputs change once a day, at the New York close (05:00–06:00 JST, before Tokyo opens), and the decision price of a Tokyo stock at 15:30 JST. Statements, analyst estimates and research still come in when Yahoo updates them; they change rarely.

### 1.2 Saved demo data and the live site (since 2026-12-11, [`demo/savedData.ts`](../src/lib/demo/savedData.ts))

Yahoo is unofficial and sometimes slow or down; the live site must still show something (owner, 2026-12-11). No storage service is used: the saved data is JSON committed in the repo.

- **What is saved** (`npm run demo-snapshot`, [`scripts/demoSnapshot.run.ts`](../src/scripts/demoSnapshot.run.ts)): `data/demo/screener.json`, the full Nikkei 225 scan (one screener row per stock, same analysis as the screener, AI research only as saved), and `data/demo/stocks/<ticker>.json`, the full analysis of **7203.T, 6762.T, 4751.T, AAPL and 7011.T** (`DEMO_TICKERS`; 7011.T since 2026-12-13, the worked example of How it works, §7.3), all taken at the same time with the same market inputs. **Needs the database** (since 2026-12-25): the saved annual reports feed the verdict as on the stock page, so without `DATABASE_URL` the run stops before writing anything; `DEMO_NO_DB=1` saves without it on purpose. `DEMO_ONLY=7011.T npm run demo-snapshot` (comma-separated tickers) analyses only those stocks and writes only their files: no scan, and `screener.json` and the other stocks are left as they are (7011.T was first saved this way, close 2026-12-11). AI summaries are not saved. If more than **10%** of the stocks fail, nothing is written, so an outage never replaces good data. Refresh it by hand and commit it (like the snapshot); it is not refreshed automatically.
- **Stock check, everywhere:** live data first. When Yahoo's part (the stock's data, macro and index prices) fails or takes longer than **10 s** (`LIVE_TIMEOUT_MS`), and the stock has saved data, the saved analysis is shown as it was saved (verdict, scores, fair value, price), with the AI summary written fresh from it when a Claude key is set, and the Data badge **"Saved data · <YYYY-MM-DD HH:mm>"** (`savedAsOf` in the response; local time of the viewer). The screener's saved scan carries the badge **"Sample data · Nikkei 225 scan <date>"**. Nothing is recalculated and nothing is written to the verdict log.
- **When a check fails** (since 2026-12-13, [`analysis/stockFailure.ts`](../src/lib/analysis/stockFailure.ts)): any failure of the live data first tries the saved analysis (only real tickers have one, so a Try stock is never called unknown). Without one, the route answers with a `code` the page turns into a designed state in the user's language (never the raw message): **`not_found`** (404) when Yahoo has no such symbol ("not found", "no symbol", "no fundamentals data found", any case); **`timeout`** (504) when Yahoo took longer than 10 s; **`live_down`** (503) for any other Yahoo failure; **`server`** (500) for anything after the data arrived. Before any of that, a ticker that doesn't have the shape of one is answered `not_found` with **400** without an outside call (§1.3), and an address over the stock-check limit gets **`busy`** (429, §1.4). The body is `{ code }` only (since 2026-12-26; before, the raw message travelled with it). In the browser ([`features/stock/utils.ts`](../src/features/stock/utils.ts) `stockErrorKind`), a response without a `code` counts by status (429 too many requests, 504 timeout, 503 live data down, anything else a server error; a 404 page that isn't the route's own is a server error, not "stock not found"), and a request that never arrives is "offline" when the browser says so, else a server error. A not-found check is not retried; the others are retried once.
- **Caching the stock check** (since 2026-12-26, `/api/stock/[ticker]`): a complete live answer (summary written, or no key, and research not still running) may be kept by the CDN for **5 minutes** and served for **10 more** while it refreshes (`Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=600`): the answer depends only on the URL (ticker and `?lang=`), never on who asks, and a cached answer doesn't count against the visitor's limit. A saved-data fallback, a summary that failed, research still running and every error are `no-store`, so a retry gets a fresh answer.
- **Screener on the live site:** since 2026-12-24 (owner) the live site offers **Run a new scan** too, as off it (about 900 Yahoo requests, 2–3 minutes; the scan route may run up to 300 s, `maxDuration`). `SCREENER_SOURCE=saved` turns live scans off and shows only the saved scan (`screenerUsesSavedScan`). Everywhere the page opens on the saved scan (since 2026-12-13, #25; read on the server, nothing fetched), with **Run a new scan** for a live one and **Load the saved scan** to go back to it (a running scan stops). Display only: rows, verdicts and scores are the saved scan's or the live scan's, unchanged.
- **One live scan at a time, shared** (since 2026-12-26, [`screener/liveScan.ts`](../src/lib/screener/liveScan.ts)): per server instance. A visitor who asks while a scan runs joins it (the rows so far, then the rest as they come); a finished scan is replayed for **1 hour** *(`SCAN_REUSE_MS`)* instead of making another ~900 Yahoo requests, with the time it started ("Scanned at"). When everyone watching has left, the scan stops after the stocks in progress and is dropped. One visitor address may start at most **3** new scans an hour *(`SCAN_STARTS_PER_HOUR`; joining or a replay doesn't count)*: past that the route answers 429 `busy`, and the page shows the saved scan with "A new scan can't start yet". A scan whose stream ends without its last event (a time limit, a crash, an error page) keeps the rows so far, with "It stopped after N of M stocks".
- **Screener table** (since 2026-12-13, #25, [`features/screener/utils.ts`](../src/features/screener/utils.ts)): sorted BUY, WAIT, AVOID, each by score, rows that couldn't be fetched last (`sortResults`); 25 rows a page; the filter bar narrows by verdict (rows that couldn't be fetched have none and only show under All), by part of the name, in English or Japanese (§7.6), or of the ticker (any case), and by industry. **Industry names** (#39, 2026-12-14): the company cell and the industry menu (labelled Industry / 業種 / Setor) show a short industry name (Autos 自動車, Airlines 空運, Electronics 電気機器 …; 35 names close to the Tokyo Stock Exchange's 33 sectors, in EN/JA/PT), mapped from Yahoo's industry by `resolveSectorKey` with the screener's own aliases (`industryNameId`, [`benchmarks/industryNames.ts`](../src/lib/benchmarks/industryNames.ts)); a stock whose industry matches none shows Yahoo's sector, and the filter uses the same groups (`industryGroupOf`). **Overrides** (#50, 2026-12-24): 19 stocks Yahoo groups oddly get their name from a ticker list instead, each with a one-line reason and its Tokyo Stock Exchange 33-sector classification ([`benchmarks/industryOverrides.ts`](../src/lib/benchmarks/industryOverrides.ts)): the seven trading houses (総合商社) get their own name, Trading houses 商社・卸売; DeNA → Internet, Fujikura and Mitsui Kinzoku → Nonferrous metals, Tokyu Corp and Keio → Railways, Hitachi and Kyocera → Electronics, Asahi Kasei and Fujifilm → Chemicals, AGC → Building materials, Teijin → Textiles, Kawasaki Heavy → Machinery. Conglomerates keeps only DNP and Toppan (was 20). The list changes only the name and the filter; the sector benchmarks never read it. Every Nikkei 225 stock in the saved scan maps to a name (tested). Each screener row carries Yahoo's `industry`; it was added to the saved scan on 2026-12-14 without re-running it (verdicts as saved). Display only: the sector benchmarks and the Japan gates keep their own aliases, so no verdict changes. Score bar: score × 10% of the track, coloured as the score (7+ green, 4–7 amber, under 4 red). Upside bar: from the centre line, right for a gain and left for a loss, full at ±100% (`upsideBar`). The basket and the tiles count only rows with a verdict.
- **Home's scan cards** ("From the latest Nikkei 225 scan", since 2026-12-13, `scanHighlights` in [`features/home/utils.ts`](../src/features/home/utils.ts)): four rows of the saved scan, read on the server when the page is built: the **two highest-scoring BUYs, the highest-scoring WAIT and the lowest-scoring AVOID**, so every verdict is seen; when a verdict has too few rows, the highest-scoring rows left fill the gap; rows whose data failed are never shown; shown in the order BUY, WAIT, AVOID. Each card gives the verdict, score, price and fair value from the scan, and one line (`highlightReason`): data warnings first ("N data warnings, so not a BUY", §6.4a), else where the fair value sits against the price (the scan's rounded `upside`), else "No fair value for this stock yet". Same Data badge as the screener. No saved scan → the section is hidden. Display only; nothing is recalculated.
- **With a database on the live site** (`DATABASE_URL` in Vercel; steps in [DATABASE.md §5](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md)): the live site then works like the local app in four ways. (1) Saved EDINET filings correct Yahoo's figures and feed the five-year durability check and the cyclical average (§2.3.1, §2.3.2), and SEC figures do the same for US stocks (§2.4); without a database none of this applies, so **live verdicts can change when the database is connected** and then match the local ones. (2) Every stock check and live scan is saved in the verdict log (§8). (3) AI research (§9) runs only with a database: with `ANTHROPIC_API_KEY` also set in Vercel it starts for visitors, within the budget guard (by default US$1 a day, US$10 a month, 20 calls a day; `RESEARCH_ENABLED=false` keeps it off). (4) Research results are cached for 7 days, so a second visitor doesn't pay again. Portfolio and track record stay local-only (next point).
- **Missing-field warning on a live scan** (since 2026-12-25, ENGINE_SPEC 5aa; [`screener/fieldCoverage.ts`](../src/lib/screener/fieldCoverage.ts) `lowCoverage`): each live-scan row carries the ten key inputs of the snapshot's missing-field check (§10, `fieldPresence`; total debt since 2026-12-26). Once at least **50** stocks are in *(`LIVE_COVERAGE_MIN_ROWS`)*, a field that fewer than **50%** of them have (the snapshot's `COVERAGE_LIMITS.minShare`, failed fetches left out) puts a warning above the table: "Yahoo may have stopped sending some figures", with each field and how many stocks have it, and that verdicts using it may be off until the source sends it again. Only the low-share rule applies (there is no previous scan to compare with in the browser). The saved scan records no fields, so it never shows the warning. A field that no row records (added to the check after a scan was taken) is left out of the list, so it reads as not recorded rather than 0% (`coverageOf`). Display only: no verdict changes. Normal levels are 93–100% for every field (last snapshot), so the warning means a real break such as 2026-12-08's missing revenue.
- **Local-only pages:** Portfolio and Track record (§11, §12) need the local database and have no sign-in, so on the live site their pages answer 404 with the app's "Page not found" screen (`app/(member)/layout.tsx` → `app/not-found.tsx`, since 2026-12-12) and their links (home page, screener basket) are hidden; "your size" on a BUY is not requested there (`LOCAL_FEATURES`, [`localFeatures.ts`](../src/lib/localFeatures.ts)).

### 1.3 Ticker input (since 2026-12-26, [`tickers.ts`](../src/lib/tickers.ts))

One rule for the stock route, the services, the debug routes and the search boxes (`normalizeTicker`):

- The input is NFKC-normalised first, so full-width `７２０３` or `７２０３．Ｔ` (what a Japanese keyboard often types) becomes `7203` / `7203.T`; then trimmed and upper-cased.
- A **Tokyo code** is four characters, a digit first, then digits or capital letters: `7203`, and since 2024 codes with a letter such as `285A` or `130A`. It gets `.T`. Before 2026-12-26 only four digits counted, so `285A` was "not found".
- Before any call to Yahoo the normalised ticker must look like a Yahoo symbol (`isTickerShape`): a letter, digit or `^` first, then letters, digits, `.`, `-`, `^` or `=`, at most 20 characters (`AAPL`, `BRK-B`, `7203.T`, `^N225`, `USDJPY=X`). Anything else is answered "not found" (400) without an outside call.
- The search box sends at most 64 characters, NFKC-normalised (`/api/search`).
- **Which suggestions, in which order** (owner, 2026-12-31: Japanese companies before US ones; `rankSuggestions` in [`lib/search/suggestions.ts`](../src/lib/search/suggestions.ts)). Yahoo's search gives five at most, US listings first, and often no Tokyo one ("ene" gave five US companies and not ENEOS; asked for Japanese results, it answers in a form the yahoo-finance2 library rejects). So the list, at most **7** rows (`MAX_SUGGESTIONS`) and each ticker once, is:
  1. a ticker typed in full, whatever its market (`KO`, `AAPL`, `7203`; `sony` gives SONY in New York first, then Sony Group in Tokyo);
  2. Japanese companies: first the Nikkei 225 list (`NIKKEI_UNIVERSE`, `nikkeiMatches`): names that start with the text, then codes (`720` → 7201, 7202, 7203), then names with a later word that does (`motor` → Honda Motor); case, spaces and punctuation don't count (`shinetsu` finds Shin-Etsu Chemical, `osk` Mitsui O.S.K. Lines); names in name order, codes in code order. **Japanese names and readings count too** (since 2026-12-31, [`search/japaneseNames.ts`](../src/lib/search/japaneseNames.ts)): each company's name and its reading in katakana from EDINET's company list (EDINETコードリスト: 提出者名, 提出者名（ヨミ）; the names match the filings), NFKC-normalised and without 株式会社 or カブシキガイシャ. A Japanese name or a reading that starts with the text ranks with the English names that do: `トヨタ`, `とよた` and half-width `ﾄﾖﾀ` → トヨタ自動車 and 豊田通商 (トヨタツウショウ); `ほんだ` → 本田技研工業; `みつびし` → the eight 三菱 companies; `line` → LINEヤフー. So kanji names show up while the reading is still being typed, before it is converted. Readings are the companies' own: 日本電気 and 日本郵政 are にっぽん, 日本航空 is にほん. Text with kanji, of two characters or more, also finds names that hold it, after those that start with it (`重工` → 三菱重工業, 川崎重工業); kana alone only from the start, so `ぐる` doesn't bring every …グループ. Hiragana counts as katakana, small kana as full-size ones and ー as nothing, because some readings write キヤノン or フイナンシヤル (`きゃのん` → キヤノン); a repeat mark is spelled out (`いすず` → いすゞ自動車), the variant kanji 髙 and 﨑 match the common 高 and 崎 (`高島屋` → 髙島屋), and `・`, `&` and spaces don't count. Text typed in Japanese shows the Japanese names, in Japanese order; other text the English ones, except on a page in Japanese, where every Nikkei 225 company in the list shows its Japanese name (§7.6). Romanised Japanese isn't read (`nihon` finds nothing; the English names say Nippon or Japan). Then Yahoo's other Tokyo listings (`.T`), in Yahoo's order;
  3. the rest in Yahoo's order, without currencies and futures.

  A row from the list shows its short name (Toyota Motor) and Yahoo's name for the exchange (Tokyo Stock Exchange). When Yahoo is slow (5 s) or fails, or the address searched too often (§1.4), the list holds only the Nikkei 225 matches. Japanese text (hiragana, katakana or kanji) is answered from the list alone: Yahoo refuses it ("Invalid Search Query"), so it isn't asked, and such a search doesn't count toward the limit. Until 2026-12-31 the list was Yahoo's alone, and Japanese text found nothing.
- **What a search box opens** (`pickSearch` in [`utils/search.ts`](../src/utils/search.ts)). Home's search and the header's are one box (`useStockSearch`, also in How it works' menu): suggestions from `/api/search` appear **280 ms** after the last keystroke (`SEARCH_DEBOUNCE_MS`). Enter (or Check) opens the row chosen with the arrow keys or the mouse; else the suggestion whose ticker is exactly the text (`7203` → 7203.T); else the top suggestion (a company name such as "Toyota" opens 7203.T). The text itself, normalised as above, is used only when no list for that text has loaded. A character other than letters, digits, spaces and `. - & ' , ( ) ・` shows an error instead (`invalidSearchChar`). Until 2026-12-31 the header's box had no suggestions and opened the text as a ticker, so a company name ("Toyota", "ene") was not found.

### 1.4 Limits and protections on the live site (since 2026-12-26)

**Requests per visitor address** ([`rateLimit.ts`](../src/lib/rateLimit.ts) `createRateLimit`, a sliding window kept in memory). Each server instance counts on its own, so this is a first line against one script hammering the site, not a hard cap across Vercel's instances; the Vercel Firewall rule below is that. The address is Vercel's `x-real-ip`, else the first `x-forwarded-for` entry (Vercel sets both itself, so a visitor can't choose them); locally every request counts as one address.

| Route | Limit | Over it |
|---|---|---|
| Stock check (`/api/stock`) | **30** a minute | 429 `busy`, with `Retry-After` |
| Search suggestions (`/api/search`) | **60** a minute (Japanese text isn't counted: it never reaches Yahoo) | Yahoo isn't asked: only the Nikkei 225 matches (§1.3; until 2026-12-31 none) |
| New live scans (`/api/screener`) | **3** an hour | 429 `busy` (§1.2) |
| Error reports (`/api/report-error`) | **10** a minute | 429 |
| Sign-in, sign-up, reset links (accounts) | per path, counted in the database (§14) | 429 |

**Time limits on outside calls:** Yahoo for a stock check 10 s together (then the saved data, §1.2), search 5 s, the market card 10 s per part, the JGB yield file 8 s (then the last saved day, §1.1), EDINET 60 s per request, SEC 15 s, the AI summary 10 s with no retry (§7.5); one database query from the app 30 s ([DATABASE.md §5](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md)).

**Security headers** on every page and route ([`securityHeaders.ts`](../src/lib/securityHeaders.ts), set in `next.config.ts`):
- `Content-Security-Policy`: everything from this site only (`default-src 'self'`); scripts from this site plus inline ones, because Next writes its page data as inline scripts (a nonce would make every page dynamic, so nothing could be prerendered); styles from this site plus inline ones; images from this site, `data:` and `blob:`; fonts from this site and `data:`; requests (`connect-src`) to this site only; no frames inside the app (`frame-src 'none'`), no plugins (`object-src 'none'`); `base-uri` and `form-action` this site. **Who may frame the app** (`frame-ancestors`): this site and the docs site, `https://yanocv.github.io`, whose demo page embeds the live app (so the docs site run on this computer, `vitepress dev` on localhost, can't frame it). In development `'unsafe-eval'` and `ws:` / `wss:` are added for hot reload. Vercel's toolbar on preview deployments loads from `vercel.live`, which the policy doesn't allow, so it doesn't show there.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment and USB off), `Cross-Origin-Opener-Policy: same-origin`; no `X-Powered-By`.
- No `X-Frame-Options`: it can't allow a second site, and `frame-ancestors` replaces it. No `Strict-Transport-Security` from the app: Vercel sends it (`max-age=63072000; includeSubDomains; preload`).

**Changes need this site's own JSON** ([`requestGuard.ts`](../src/lib/requestGuard.ts) `mutationRefusal`): a POST, PUT or PATCH to the portfolio, track record or error-report routes is refused with **403** `cross_site` when its `Origin` isn't this site, or, without an `Origin`, the browser marks it as coming from another site (`Sec-Fetch-Site` other than `same-origin` / `none`); and with **415** `not_json` when its body isn't `application/json`, because a form or text body is what another site's page can send without the browser asking first. Requests with neither header come from scripts and tools, not from a page in someone's browser, so they pass the origin check. The session cookie's SameSite=Lax is the first lock; this is the second.

**Errors in visitors' browsers** ([`hooks/useReportError.ts`](../src/hooks/useReportError.ts) → `/api/report-error`, [`clientErrors.ts`](../src/lib/clientErrors.ts)): an error screen sends the error's message, Next's digest and the page path. The server cuts email addresses and long tokens (32 or more letters, digits, `-` or `_` in a row) from the message, the query string and hash from the path (a reset link carries its token there), caps the message at 500 characters and writes one `[client-error]` line to the server log, where Vercel's logs show it. Nothing is stored. Only JSON from this site's pages, at most 4 KB; a report that fails is dropped.

**Not in code (owner, ENGINE_SPEC §15):** a Vercel Firewall rate-limit rule on `/api/stock` and `/api/screener` across all instances; Dependabot alerts and security updates turned on in the repository settings (`.github/dependabot.yml` proposes weekly updates; CI fails on a high or critical advisory in the app's own packages, `npm audit --omit=dev --audit-level=high`); `SCREENER_SOURCE=saved` as the switch that turns live scans off if Yahoo starts refusing them.

---

## 2. Data sources

| Data | Source | File |
|---|---|---|
| Price, shares outstanding, total debt, cash, analyst EPS estimates, dividend rate, sector | Yahoo Finance `quoteSummary` (figures we can't calculate; compared with a second source where one exists) | `services/yahooFinance.ts` |
| **Ratios** (EPS, P/E, P/B, P/S, ROE, margins, D/E, current ratio, dividend yield, payout, revenue growth, beta) | **Calculated by us** from the raw figures (§2.1, since 2026-12-03). Yahoo's ready-made ratios are used only where ours can't be calculated, and are compared with ours | `formulas/ownRatios.ts` |
| Free cash flow used by scores and lens checks | Latest **annual statement** figure (`completeFinancials`); Yahoo's last-12-month figure only when there are no statements. **Free cash flow = operating cash flow − capital expenditure; unknown (not equal to operating cash flow) when Yahoo has no capital expenditure** and its free-cash-flow field is just operating cash flow (since 2026-12-03, `mapCashFlow`; JAL, JR West and 16 more Nikkei 225 stocks: JAL showed ¥395B "FCF" and a fair value of ¥20,001). A Yahoo figure that already differs from operating cash flow is kept. When the cash-flow statements exist but no year has a free cash flow, FCF stays **unknown** (neutral, listed as missing); Yahoo's quote figure is not used as a substitute, since it is the same unreliable source (Aeon: −¥543B including its bank's lending). The quote field was unreliable (TDK −¥34B vs +¥209B reported, Nov 2026) | `formulas/statements.ts` |
| EPS and P/E | **Our trailing 12-month EPS** (since 2026-12-03): sum of the last four quarters' net income ÷ shares outstanding, when four consecutive quarters (70–110 days apart) exist and are at least as recent as the latest annual statement (`trailingTwelveMonths`); otherwise Yahoo's trailing EPS (`epsBasis` = `ttm` / `yahoo`, shown next to EPS). Either one is used unless it **contradicts the latest annual statement** (opposite sign, or more than 2× off net income ÷ shares, or missing): then EPS = statement net income ÷ shares and P/E = price ÷ that EPS (`completeFinancials`, since 2026-11-23; `epsBasis` = `annual`). Catches stale fields after stock splits (Tokio Marine 15:1, Sep 2026: −¥4.29 vs +¥18.95) and one-off-inflated 12-month figures (ORIX ¥861 vs ¥417). **Exception (2026-11-25):** no override when the statement row contradicts itself, i.e. its own diluted EPS has the opposite sign to its net income (Takeda FY2026: net income −¥152B, diluted EPS +¥119.64); Yahoo's EPS is kept. **When Yahoo's EPS was overridden** (it existed but contradicted the statement), Yahoo's quarterly EPS growth and ROE come from the same distorted 12-month figures, so growth is not used (kept as `quarterlyEpsGrowth` for display) and **ROE = statement net income ÷ latest annual shareholder equity** (since 2026-12-02; Mitsubishi Materials: one-off gain, Yahoo EPS ¥1,189 vs ¥311, growth +630%, ROE 22% vs 5.5%). **Our 12-month EPS kept when the analysts back it** (since 2026-12-09, `ttmBeatsAnnual`): the annual statement can be up to a year old or contain a one-off, so when *our* four-quarter EPS contradicts it, the four-quarter figure is kept if it is closer to the analysts' current-year estimate (at least **3** analysts, *param `dcf.forecastMinAnalysts`*) — unless that estimate is itself a one-off against the annual figure (`oneOffForecast`: more than 1.5× it and next year's estimate doesn't hold up). Without enough analysts the annual figure is used, as before. Yahoo agreeing with our figure is not counted: its trailing EPS usually holds the same one-off quarter. Of the 25 stocks on the annual basis on 2026-12-09, the analysts were closer to the four quarters in 18 of 22 decidable cases (Renesas ¥332 vs −¥28 annual, analysts ¥238; Yamaha Motor ¥150 vs ¥16.6, analysts ¥187; Shiseido, Seiko Epson, Teijin, Takeda); Sapporo (¥796 with the gain from selling its real-estate business, analysts ¥783 holding the same gain) stays on the annual figure. Verdicts: Sharp and Chubu Electric WAIT → AVOID, TEPCO and Nippon Steel AVOID → WAIT | `formulas/statements.ts` |
| EPS growth and PEG used by scores, reasons, lenses and the Japan filter | **Sustainable growth** = the DCF's conservative growth estimate (§5.4 growth step), in percent (`withSustainableGrowth`, since 2026-12-01). Yahoo's `earningsGrowth` compares one quarter with the same quarter a year ago (JX Advanced Metals +85.8% while annual EPS was flat to analysts; ORIX +263%), so it is kept only for display (`quarterlyEpsGrowth`) and as one clipped input to the DCF growth estimate. **PEG** = P/E ÷ (growth + dividend yield), Lynch's dividend-adjusted form; only when growth is at least **5%** *(param `lynch.minGrowthPct`)* and P/E > 0, otherwise none (neutral): PEG is a growth-stock measure, and Toyota at P/E 10 with 1.9% growth would be penalised as "PEG 5". Yahoo's own PEG is not used | `formulas/statements.ts` |
| Balance sheet (equity, assets, liabilities, retained earnings) | Latest quarterly or annual statement, whichever is newer (`completeBalanceSheet`). Yahoo's snapshot has returned no balance sheet since Nov 2024; debt and cash from the snapshot are kept when present | `formulas/balanceSheet.ts` |
| **Dividend per share, full year** (shown on the verdict card; not scored) | Yahoo's annual dividend rate (interim + year-end), else the total of the last 12 months; 0 when the yield is 0 (no dividend). Shown per share and per 100 shares (Japan's trading unit), with the yield. **Cross-check** (since 2026-12-03): dividends paid in the latest annual cash-flow statement ÷ shares outstanding, shown below it. It lags by up to a year (a fiscal year pays the previous year-end dividend plus this year's interim) and uses today's share count. **Reconciled** (`reconcileDividend`, since 2026-12-07; `financials.dividendStatus`): within **1.25×** *(param `dividends.mismatchRatio`)* → `agree`. Yahoo higher by up to **2×** *(param `dividends.replaceRatio`)* while the paid amount rose from the year before → `raised`: the paid figure lags a rising dividend; Yahoo's rate kept, a note explains (McDonald's Japan ¥64 vs ¥49 paid, ¥42 the year before). More than 2× apart with Yahoo higher: `raised` too when the paid amount itself rose at least **1.5×** in a year *(param `dividends.fastRaise`; Fujikura ¥3.8 → ¥6.6 → ¥11 → ¥27 paid, Yahoo ¥61.67)*; otherwise the **lower, paid figure is used** as the dividend and for the yield, payout, Graham card and Japan-filter yield check (`replaced`; Yahoo's rate kept in `dividendPerShareYahoo` and shown in a warning). Credit Saison Dec 2026: Yahoo ¥350, paid ¥125, the company's own dividend ¥130 → ¥125 used. Anything else (Yahoo lower by more than 1.25×, a falling paid amount, exactly one of them zero) → `disagree`, with the warning to check the company's own announcement. Nikkei 225, 2026-12-07: 127 agree, 63 raised, 12 replaced, 19 disagree, 4 no paid figure. `dividendPaidPerShare`, `reconcileDividend` | `services/yahooFinance.ts`, `formulas/statements.ts` |
| Annual and quarterly statements (income, balance, cash flow) | Yahoo Finance time series | `services/financialHistoryService.ts` |
| Daily prices (5 years) | Yahoo Finance | `financialHistoryService.ts` `fetchPriceHistory` |
| VIX, S&P 500, Nikkei 225, USD/JPY, US 10Y (`^TNX`), oil, gold | Yahoo Finance quotes | `services/macroService.ts` |
| S&P 500 and Nikkei 225 trend (≈13 months of closes) | Yahoo Finance chart | `macroService.ts` |
| Japan 10-year government bond yield | Ministry of Finance daily CSV (`jgbcm.csv`, Shift_JIS, the current month); the last saved day when it has none (table `market_values`, §1.1) | `macroService.ts` `jgbTenYearDays`, `jgbTenYear`; `db/marketValueStore.ts` |
| News headlines | Yahoo Finance search | `services/newsService.ts` |

Any source that fails returns `null`; the analysis continues without it.

**Missing data is never treated as zero.** A missing input leaves its score unchanged (neutral) and lowers confidence (§6.6).

**Unknown debt stays unknown** (since 2026-12-26): when Yahoo sends neither total debt nor long-term debt, `totalDebt` is `null`, not 0. Our D/E is then left to Yahoo's own ratio, or missing (§2.1); Graham's net-cash check and the net-cash pass of Japan gate 3 need a known debt; EV / operating profit isn't shown (§7.4); and the DCF on cash flow adds no net cash (§5.4; since 2026-12-31 it never subtracts debt). Before, a missing figure read as "no debt", which could pass a debt check it shouldn't. Total debt is one of the key fields of the missing-field check (§1.2, §10). Snapshot 2026-12-25 (Nikkei 225): every stock has a debt figure, so no verdict or fair value changed.

### 2.1 Our own ratios ([`formulas/ownRatios.ts`](../src/lib/formulas/ownRatios.ts) `withOwnRatios`, since 2026-12-03)

Owner decision (DATA_PLAN.md): data sources give raw reported figures; every ratio is calculated here. Yahoo's ready-made ratio is used **only when ours can't be calculated** (an input is missing). When ours is calculated but has no meaningful value (P/E or payout with a loss, P/B with negative equity), it is **none**, never Yahoo's.

**Twelve-month figures** (net income, revenue, operating income) are on the **same period basis as EPS**: the last four quarters when EPS came from them, otherwise the latest annual statement. So ROE and margins never mix a one-off quarter with an annual EPS.

| Ratio | Formula |
|---|---|
| EPS | See §2 (last four quarters ÷ shares, checked against the annual statement) |
| P/E | price ÷ EPS; none when EPS ≤ 0 |
| P/B | price ÷ (owners' equity ÷ shares); none when equity < 0. Equity = latest balance sheet, quarterly or annual (`completeBalanceSheet`), excluding minority interests |
| P/S | price × shares ÷ 12-month revenue |
| ROE | 12-month net income (EPS × shares) ÷ average owners' equity (latest balance sheet and the one 330–400 days earlier; latest alone when there is none) |
| Operating margin | 12-month operating income ÷ 12-month revenue |
| Net margin | 12-month net income ÷ 12-month revenue |
| D/E | total debt ÷ owners' equity |
| Current ratio | current assets ÷ current liabilities (none for banks and insurers, which don't report them) |
| Dividend yield | annual dividend per share (§2) ÷ price |
| Payout ratio | annual dividend per share ÷ EPS; none when EPS ≤ 0 |
| Revenue growth | latest annual revenue ÷ the previous year's (320–410 days apart) − 1. Was Yahoo's latest quarter vs the same quarter a year before. Revenue is Yahoo's `totalRevenue`, or `operatingRevenue` when that is missing: on 2026-12-08 Yahoo stopped sending `totalRevenue` for every Tokyo stock checked, which emptied the revenue history and dropped revenue CAGR from the growth estimate (§5.2; Canon's growth went 3.8% → 8.2% and its verdict WAIT → BUY until the fallback was added) |
| Beta | weekly returns over the last **104 weeks** *(param `ownRatios.betaWeeks`)*: covariance(stock, index) ÷ variance(index), last close of each calendar week, consecutive weeks only; at least **52** returns *(param `ownRatios.betaMinWeeks`)*. Then **adjusted** toward 1: **2/3 × measured + 1/3 × 1.0** *(param `ownRatios.betaAdjustWeight`; the Blume adjustment, Bloomberg's default "adjusted beta"; owner, 2026-12-03)*, because measured betas drift toward 1 (Fujikura 2.18 → 1.79). Index: **TOPIX** for Tokyo stocks (through the NEXT FUNDS TOPIX ETF, 1306.T, which Yahoo serves reliably), **S&P 500** for US stocks; fetched once and kept for 6 hours (`fetchIndexPrices`). Was Yahoo's beta (Inpex −0.1, Kioxia none) |

**Comparison** (`dataChecks` in the response): for each ratio, our value, Yahoo's, and whether they **disagree**: opposite signs, or more than **10%** apart relative to the larger *(param `ownRatios.checkTolerance`)*, and for percent figures also more than **1 point** apart *(param `ownRatios.checkPctFloor`)*. **Beta, revenue growth and payout ratio are never flagged**: Yahoo measures them differently (monthly beta against another index; one quarter vs a year before; dividends paid ÷ trailing EPS), so a difference is expected. Both values are still listed. The Key Metrics card shows Yahoo's figure in amber under ours when they disagree. **Share count**: Yahoo's quote figure is used (it follows splits); the latest balance-sheet count (issued minus treasury shares) is compared with it and a warning is shown when they disagree (Renesas, Dec 2026: the latest quarterly balance sheet on Yahoo showed 143.9 million shares vs 1.83 billion). A disagreement doesn't change the verdict yet (DATA_PLAN.md step 6).

---

### 2.2 Hand-checked against the companies' own results ([`formulas/handChecked.fixtures.ts`](../src/lib/formulas/handChecked.fixtures.ts), since 2026-12-04)
Proof that the maths and the data are right, not only consistent (ENGINE_SPEC §10.3 step 5w, DATA_PLAN §4). For each company in the fixtures, the figures were copied by hand from its own published annual results (決算短信), never from a data site:

1. **Formulas** (`handChecked.test.ts`, part of `npm run test:run`): the published raw figures go through our real pipeline code (`completeFinancials` → `withOwnRatios`, §2–§2.1) and must give what the company printed: **ROE** within the printed rounding (±0.05 pt) plus 1%; **book value per share** within 1%. **EPS**: ours is net income ÷ **today's** shares (year-end shares, excluding treasury shares), because a valuation is per share owned from now on; the company divides by the **average** shares during the year. The test checks ours equals net income ÷ year-end shares, that the printed EPS restated to our share count matches within 1%, and that net income ÷ average shares reproduces the printed EPS. With buybacks ours is slightly higher (Haseko ¥207.2 vs ¥204.54 printed, +1.3%; Toyota identical to two decimals).
2. **Data** (`npm run snapshot`, CALCULATIONS §10): Yahoo's annual statement row for the same fiscal year end is compared with the official net income, equity, year-end shares and operating cash flow; **within 1%** is ok (DATA_PLAN §3), otherwise the report marks it **check**.

| Company | Document | ROE printed / ours | BPS printed / ours | Yahoo vs official (4 figures) |
|---|---|---|---|---|
| Toyota (IFRS) | 決算短信 FY2026-03, 2026-05-08 | 10.1% / 10.15% | ¥3,062.82 / ¥3,062.8 | all 0% (2026-12-04) |
| Haseko (J-GAAP) | Results FY2026-03 (English translation of the 決算短信), 2026-05-15 | 10.0% / 10.02% | ¥2,126.38 / ¥2,126.4 | all 0% (2026-12-04) |

Free cash flow can't be hand-checked from the 決算短信: it prints investing cash flow, not capital expenditure. Add companies by copying their 決算短信 summary page and share-count note into the fixtures.

### 2.3 EDINET: the companies' own annual reports ([`edinet/`](../src/lib/edinet/), since 2026-12-10)

Official figures from the FSA's EDINET API v2 (spec "EDINET API仕様書 Version 2", 2026-06-03), compared with Yahoo's (DATA_PLAN step 3). Since 2026-12-10 the verdict uses them where Yahoo's disagree (§2.3.1).

1. **Key**: `EDINET_API_KEY` in `.env.local` (free, from the EDINET site). Server only; the key is never logged.
2. **Index of filings** (`syncIndex` in [`edinet/sync.ts`](../src/lib/edinet/sync.ts)): EDINET has no "latest report of company X" call, only a list of all documents filed on a given day. We fetch the list for each of the last **400 days** (an annual report is filed within 3 months of the year end, so this covers every company's latest one), one request a second, and keep the listed companies' annual and half-year reports and their corrections (document types 120, 130, 160, 170; ordinance 010) in `edinet_documents`. A past day's list, once fetched on a later day, is final; today's is fetched again. A later list that marks a document withdrawn updates it. First run: about 400 requests (~7 minutes); after that, only the new days.
3. **Latest annual report** of a Tokyo ticker: securities code = the 4-character code + "0" (`7203.T` → `72030`); the 有価証券報告書 (type 120) with the latest fiscal year end that is not withdrawn and has a CSV.
4. **Download**: the XBRL → CSV ZIP (type=5). EDINET answers errors with HTTP 200 and a JSON body; the Content-Type tells them apart. The main report's CSV is the `XBRL_TO_CSV/jpcrp…csv` file (not the auditors' `jpaud…`). Figures read are cached in `edinet_figures`, so each report is downloaded once.
5. **Figures** (`extractFigures` in [`edinet/xbrlCsv.ts`](../src/lib/edinet/xbrlCsv.ts)), for the fiscal year (context `CurrentYearDuration` for flows, `CurrentYearInstant` for balances). Group (連結) figures; the parent's (個別, `_NonConsolidatedMember`) only when the company reports no group figures. Accounting standard (J-GAAP, IFRS, US GAAP) from the element names. Element IDs are tried in order, the 経営指標等 summary first, the statements second (list in `CANDIDATES`):
   - revenue (J-GAAP also operating revenue, or ordinary income for banks), net income attributable to owners of the parent, operating cash flow, EPS;
   - equity attributable to owners: IFRS and US GAAP report it; J-GAAP = net assets − non-controlling interests − share options;
   - IFRS revenue: the income statement's total revenue **before** the summary figure, because some summaries show net revenue (Credit Saison: 純収益 ¥472.8bn in the summary, total revenue ¥546.3bn in the statement, the figure Yahoo reports);
   - capex = purchase of fixed assets in one line where the company files it so (J-GAAP "purchase of non-current assets": railways, builders, utilities), else purchase of PPE **plus** purchase of intangible assets (software), the same scope as Yahoo's capital expenditure; for IFRS also the combined PPE-and-intangibles line (Credit Saison). Companies with their own format (Toyota includes vehicles leased to others) show as not found;
   - a candidate written `*:Name` matches that name under **any prefix**: companies file some figures under their own prefix (Toyota's revenue is `jpcrp030000-asr_E02144-000:OperatingRevenuesIFRSKeyFinancialData`);
   - shares outstanding = issued shares (parent) − treasury shares.
6. **Check** (`checkAgainstYahoo`): Yahoo's annual row with the same fiscal year end (±20 days). **Agree** when within **1%** (DATA_PLAN §3), otherwise **disagree**; a figure missing on one side is listed as such. **Split**: shares that differ by a whole ratio (2, 3, 4, 5, 10…, within 1%; `isSplitRatio`) are a stock split after the year end (EDINET counts shares at the year end, Yahoo after the split), not an error.
   Known definition differences, not errors: banks' and insurers' revenue (EDINET's 経常収益 / ordinary income vs Yahoo's net revenue).
7. **Report**: `npm run edinet-check` → `data/edinet/check.md` (Nikkei 225) or `check-partial.md` (`EDINET_TICKERS=7203,8253`): counts per figure, every disagreement (largest first), figures not found in a filing (element names to add), companies with no report read.

**First real run (2026-12-10, owner's key)**: the CSV layout (UTF-16LE, tab-separated, quoted) and the treasury-share context were as expected. Toyota (IFRS) and Credit Saison (IFRS): revenue, net income, equity, operating cash flow and shares all agree with Yahoo within 1% after the two fixes above; Toyota's capex is not found (own format).

**Full Nikkei 225 run (2026-12-10)**, after the split check and the capex scope fix (agree / disagree / split / Yahoo missing / EDINET missing): revenue 199 / 19 / 0 / 2 / 5; net income 218 / 5 / 0 / 2 / 0; equity 216 / 6 / 0 / 2 / 1; operating cash flow 196 / 3 / 0 / 25 / 1; capex 154 / 13 / 0 / 37 / 21 (was 35 agree / 111 disagree before the scope fix); shares 194 / 8 / 21 / 2 / 0. What the disagreements are:
- **Yahoo errors** (the filing is right): Nidec equity (Yahoo ¥19bn, filing ¥794bn); net income at Sompo (Yahoo ¥243bn, filing ¥640bn), MS&AD (¥787bn vs ¥511bn), Mitsubishi Heavy (¥245bn vs ¥332bn) and JPX (¥61bn vs ¥79bn).
- **Different definitions, not errors**: revenue at banks, brokers and insurers (filing = ordinary income or total revenue, Yahoo = net revenue), ORIX, Takashimaya (net vs gross sales), and capex at carmakers (Nissan, Honda, Subaru: Yahoo includes vehicles leased to others).
- **Archion** (543A.T): a new holding company whose first filing is the parent alone (one share, a small loss), so nothing compares.
- 25 companies have a figure not found in the filing (mostly capex in a company's own format).

**Yahoo's last full year is stale, not wrong in general.** Sompo, Mitsubishi Heavy and JPX: Yahoo's net income for the year to March 2026 is about the figure of a year earlier or lower (JPX ¥61bn, the filing ¥79bn), while their equity agrees. Yahoo works out the year's last quarter as the full year minus nine months, so that quarter is wrong too (JPX Jan–Mar 2026: ¥6bn; with the filing's year, ¥24bn, in line with its other quarters). MS&AD moved to IFRS: the filing's figures are IFRS, Yahoo's year is the old J-GAAP one (its newer quarters are IFRS: equity ¥6.7tn in June 2026 vs ¥4.8tn in March).

### 2.3.1 Official figures replace Yahoo's where they disagree ([`edinet/apply.ts`](../src/lib/edinet/apply.ts), since 2026-12-10)

`applyFiling`, called by `analyzeStock` for Tokyo tickers before anything else uses the statements, so EPS, ROE, P/B, free cash flow, fair value and the verdict all use the corrected figures:

1. **Filing**: the latest annual securities report whose figures are saved in the database (`latestSavedAnnual`), i.e. read by `npm run edinet-check`. Nothing is downloaded while a verdict is worked out; after the June filing season, run `npm run edinet-check` again. Only **group (consolidated) figures in yen**: a parent-only filing (Archion, a new holding company) is not used.
2. **Year**: Yahoo's annual row with the same fiscal year end (±20 days). No row, no change.
3. **Replaced** when the two differ by more than **1%** (the check of §2.3), or Yahoo has no value on that row:
   - **net income** and that year's EPS (the filing's basic EPS, also used as diluted EPS);
   - **equity attributable to owners**, on the annual row and on Yahoo's quarterly row for the same date (a copy of the annual one);
   - **operating cash flow**; free cash flow on that row = the new operating cash flow − Yahoo's capex.
4. **Last quarter**: when net income is replaced and the year's equity agrees (both sides on the same accounting standard), Yahoo's quarter ending at the year end is moved by the same amount (Yahoo derives it as the year minus nine months). This corrects the 12-month EPS. When the equity also differs (another standard, e.g. MS&AD's move to IFRS) the quarters are left alone.
5. **Not replaced**: revenue (banks, brokers, insurers and some retailers define it differently), capex (Yahoo counts carmakers' vehicles leased to others) and shares (a split after the year end).
6. **Shown**: the stock card lists each replaced figure with Yahoo's ("Corrected from the official annual report…"); the response has `filingCorrections`. The verdict log stores the corrected statements. No confidence penalty: the figure used is the official one.
7. `EDINET_CORRECTIONS=false` turns it off (e.g. to compare).

Affected in the Nikkei 225 (run of 2026-12-10): net income at Sompo, MS&AD, Mitsubishi Heavy and JPX; equity at Nidec, MS&AD, Trend Micro, CyberAgent and Tokyo Electron (the last three 1–2.4%); operating cash flow at Yamaha, MS&AD and Kyowa Kirin. Archion is skipped (parent only).

**Snapshot 2026-12-10 19:00 → 19:07 JST** (both changes of the day: filing figures and market inputs at the last close): no verdict changed (BUY 2, WAIT 217, AVOID 6). Sompo: 12-month EPS ¥348 → ¥799, ROE 6.3% → 14.6%, fair value ¥7,354 → ¥12,487 against ¥7,275, score 4.1 → 6.6, still WAIT. JPX: EPS ¥83 → ¥101, fair value ¥991 → ¥1,076. Mitsubishi Heavy: EPS ¥99 → ¥125, score 3.8 → 4.2. Nidec: P/B 106.7 → 2.5 and the book-value data warning gone; still AVOID (a real ¥565bn loss). Yamaha: fair value ¥837 → ¥712 (lower operating cash flow). MS&AD: almost nothing moves, because its 12-month figures come from Yahoo's quarters and its newest equity from the June 2026 quarter, which is already IFRS.

### 2.3.2 Five-year record from the annual report ([`edinet/durability.ts`](../src/lib/edinet/durability.ts), since 2026-12-10)

Every annual securities report has a 5-year table of key figures (経営指標等). `extractFigures` reads it as `history`: the same element names as this year's figures, with contexts `Prior1YearDuration` … `Prior4YearDuration` (instants for equity), newest first. The statements only carry this year and the one before, so the older years come from the table. Not kept: per-share figures (EPS, dividends), because the table does not adjust them for later stock splits (Toyota's dividend shows ¥148 then ¥95 across its 5 : 1 split). J-GAAP equity in the older years is net assets (non-controlling interests are only in the statements). Year ends: the report's year end moved back by whole years (`yearsBefore`; a 29 February becomes the 28th). Figures saved before the table was read are downloaded again by the next `npm run edinet-check`. Only group (consolidated) figures in yen are used.

**Durability check** (`durabilityOf`, ENGINE_SPEC §10.5 item 4, "survival first"):

| Measure | Rule | Param |
|---|---|---|
| Years judged | the table's years with a net income figure; fewer than **4**: not judged (neutral, no confidence change) | `durability.minYears` |
| Loss years | years with net income attributable to owners **< 0** | |
| Gate | losses in **2 or more** of the years → **at most WAIT** (reason "Lost money in 2 of the last 5 years (annual reports)"); one loss year passes; no loss → reason for "Profitable in each of the last 5 years" | `durability.maxLossYears` |
| Shown only | years with negative operating cash flow (banks, insurers and builders swing with deposits and inventory: Haseko −¥52bn in one profitable year); median of the company's own ROE | |

The card "Five-year record (annual reports)" on the stock page shows the table (year end, net income, operating cash flow, ROE) and the result. US stocks get the same record from their 10-K reports (§2.4). Stocks with no official filing (ADRs, Tokyo stocks without a saved report) have no record: the gate does not apply.

**Cyclical average** (§5.1a): `normalizedEarnings` takes the table's net income years too. The report's years win over Yahoo's for the same fiscal year (±20 days); Yahoo's rows fill the years the report doesn't cover; at most 5 years. Yahoo usually has 3–4 years, so the average now covers more of the cycle.

**First run (2026-12-10)**: the table was read for all 225 Nikkei companies; 214 judged. **15 fail** (loss in 2 or more of 5 years): Nidec, Kioxia, TEPCO, Sumitomo Pharma, Sharp, SoftBank Group, Nissan, Rohm, JGC, UBE, Konica Minolta, Rakuten (5 of 5), Dentsu, AGC, Shiseido. 27 have one loss year and pass, mostly the COVID year (April 2021–March 2022) at airlines and railways. Snapshot 19:07 → 19:21 JST: no verdict changed (BUY 2, WAIT 217, AVOID 6); none of the 15 was a BUY. Cyclical fair values moved, because the fifth year is now in the average: ANA ¥5,219 → ¥3,067 (price ¥3,340; the COVID loss of ¥144bn enters the average) and JAL ¥2,180 → ¥917 for the same reason; Kioxia ¥1,456 → ¥986, Lasertec ¥6,440 → ¥5,779; up where the fifth year was strong and the average now tops trailing EPS, which is then used: ENEOS ¥552 → ¥700, Tosoh ¥1,510 → ¥1,777, Sumitomo Metal Mining ¥1,683 → ¥2,265, Denka ¥557 → ¥858.

### 2.4 SEC EDGAR: US companies' 10-K reports ([`sec/`](../src/lib/sec/), since 2026-12-10)

The US counterpart of §2.3 (DATA_PLAN step 5). Free, no key. SEC asks automated clients to name themselves; `SEC_USER_AGENT` in `.env.local` sets the name (SEC suggests a company name and contact address), the default names the app only, and SEC allows 10 requests a second.

1. **Company number** (`cikFor` in [`sec/client.ts`](../src/lib/sec/client.ts)): EDGAR's company search (`efts.sec.gov`), exact ticker match (the ticker list on www.sec.gov refuses clients without a contact address). Saved in `sec_companies`; a ticker SEC doesn't know is looked up again after 30 days. A ticker that moved to a new holding company with no 10-K yet gets nothing (ExxonMobil, December 2026: XOM now belongs to ExxonMobil Holdings Corp).
2. **Facts** (`companyFacts`): every XBRL figure the company has filed, one request (1–5 MB) to `data.sec.gov/api/xbrl/companyfacts`. Saved in `sec_figures` and read again after **7 days**; a failed request uses the saved figures. The stock page fetches them for a US ticker when stale (`officialFilingFor` in `analyzeStock.ts`), so no script is needed.
3. **Figures** (`secAnnualFigures` in [`sec/facts.ts`](../src/lib/sec/facts.ts)), US GAAP 10-K reports only (10-K, 10-K/A, 10-KT); foreign filers (20-F, IFRS: most ADRs) have none and get nothing. A year = a full-year duration (330–400 days) or a year-end instant (±7 days); the latest filed value wins (restatements). Tags tried in order (`SEC_TAGS`):
   - revenue: RevenueFromContractWithCustomerExcludingAssessedTax, Revenues, SalesRevenueNet, …IncludingAssessedTax;
   - net income: NetIncomeLoss (attributable to the parent), NetIncomeLossAvailableToCommonStockholdersBasic;
   - equity attributable to owners: StockholdersEquity; else the total including minority interests minus MinorityInterest (AT&T: $126.5bn − $16.0bn = $110.5bn, Yahoo's figure); with no MinorityInterest figure, the total only when the year's profit has no minority share (ProfitLoss within 0.5% of NetIncomeLoss); otherwise unknown, never the total alone (Visa and J&J: unknown);
   - operating cash flow, capex (PaymentsToAcquirePropertyPlantAndEquipment, …ProductiveAssets), basic EPS; shares from the cover page (as of the filing date).
   - **Five years**: the latest fiscal year and the four before it, one fiscal year apart (345–385 days; a change of fiscal year ends the run), with their own end dates (52/53-week years). ROE = net income ÷ the average of the year's opening and closing equity (closing alone without an opening figure); 10-Ks report no ROE of their own.
4. **Used like EDINET's**: the corrections of §2.3.1 (only when the filing's currency is the statements' currency: USD), the five-year record and its gate (§2.3.2), and the cyclical average. The card names the source ("SEC 10-K").
5. **Check**: `npm run sec-check` → `data/sec/check.md` for 30 large US companies (`SEC_TICKERS=AAPL,MSFT` → `check-partial.md`), the same report as §2.3.

**First run (2026-12-10)**, 30 companies (29 read; XOM see above): net income agrees for 28 of 28, operating cash flow 28 of 28, equity 26 of 26 (2 unknown), revenue 24 of 28 (gaps are definitions: Berkshire, Visa gross vs net), capex 25 of 26, shares 21 of 25 (Nike and Berkshire count share classes differently; not used). So for large US companies Yahoo's statements are right and corrections are rare. Five-year record: Intel fails (losses in 2 of 5 years); Amazon, Berkshire and AT&T have one loss year and pass; the other 25 had no loss.

## 3. Market: macro score and regime

### 3.1 Index trend ([`formulas/indexTrend.ts`](../src/lib/formulas/indexTrend.ts))
For the S&P 500 and the Nikkei 225 (TOPIX has no history on Yahoo):
- `vsSma200Pct` = (last close ÷ 200-day average − 1) × 100
- `drawdownPct` = (1 − last close ÷ highest close of the last 252 sessions) × 100

Index **levels are never used**: they drift up over time, so a fixed level would always read "bullish".

### 3.2 Trend → signal ([`scoring/macroRegime.ts`](../src/lib/scoring/macroRegime.ts) `classifyIndexTrend`)
| Signal | Rule *(param `regime`)* |
|---|---|
| Bearish | drawdown > 20%, **or** below the 200-day average and drawdown ≥ 10% |
| Bullish | above the 200-day average **and** drawdown < 10% |
| Neutral | anything else |

### 3.3 Market regime (`determineMacroRegime`)
Each factor votes +1 / 0 / −1, and the votes are summed:
| Factor | +1 | 0 | −1 |
|---|---|---|---|
| VIX | < 18 | 18–28 | > 28 |
| S&P 500 trend | bullish | neutral | bearish |
| Nikkei 225 trend | bullish | neutral | bearish |
| USD/JPY | < 140 | 140–160 | > 160 |

Sum ≥ 2 → **risk-on**, ≤ −2 → **risk-off**, otherwise **neutral**.

Extra margin of safety a BUY needs *(param `regime.mosBonus`)*: risk-on +0%, neutral +5%, risk-off +10%. How it is applied: §6.2 and §6.5.

**Shown on Home** ([`api/market`](../src/app/api/market/route.ts), display only, no effect on any verdict; layout of 2026-12-13): the card "Markets" lists Nikkei 225 (`^N225`), TOPIX ETF (`1306.T`; Yahoo has no prices for the TOPIX index, the same stand-in as for beta and the track record), S&P 500 (`^GSPC`) and USD/JPY (`JPY=X`). Each shows its **last finished close** and the % change against the close before it, from Yahoo daily bars (`yf.chart`, 100 days), cut like the verdict (§1.1): Tokyo symbols at 15:30 JST, the others at 16:00 New York (USD/JPY trades round the clock and is cut there too); a bar whose session started after the last close is dropped (`indexSeries`, [`markets/indexSeries.ts`](../src/lib/markets/indexSeries.ts)). The sparkline draws the last **60** finished closes (`SPARK_SESSIONS`), green when the last day rose, red when it fell; a symbol with fewer than two closes is left out. Under the rows, "Market mood" is the same `determineMacroRegime` on the same `fetchMacroData()` as a stock check: risk-on "Risk-on" (BUY colour), neutral "Neutral" (WAIT colour), risk-off "Risk-off" (AVOID colour), then "A BUY needs an extra N% discount" (or "no extra discount" for risk-on). When the macro data takes longer than 10 s or fails, the card shows the indices without the mood; when no index comes back, the card is hidden. Refreshed every 5 minutes (5-minute cache).

### 3.4 Macro score 0–10 ([`scoring/macroScore.ts`](../src/lib/scoring/macroScore.ts))
Average of factor scores, VIX counted twice:
- VIX: < 15 → 8.5 · < 20 → 6.5 · < 30 → 4 · else 2
- Each index trend: bullish 7 · neutral 5 · bearish 3
- USD/JPY: > 160 → 3 · > 150 → 5 · > 130 → 6.5 · else 7 (same for every stock today; per-stock currency sensitivity is planned, ENGINE_SPEC §9 P4)

No data → 5.

---

## 4. Technicals ([`formulas/rsi.ts`](../src/lib/formulas/rsi.ts))
From daily closes:
- **RSI (14)**: ≥ 70 overbought, ≤ 30 oversold, else neutral.
- **SMA 50 and SMA 200**: price above or below each.
- **52-week position**: (price − 52w low) ÷ (52w high − 52w low) × 100.

---

## 5. Fair value

### 5.1 Method by company type ([`formulas/fairValue.ts`](../src/lib/formulas/fairValue.ts) `estimateFairValue`)
| Company | Method |
|---|---|
| Sector "Financial Services", except insurers (banks, brokers, leasing) | **P/B–ROE** (§5.5) |
| Insurers (industry "Insurance…") | **DCF on earnings** (`dcf-earnings`, §5.2–5.4, earnings basis always): book value is swollen by unrealized gains on shareholdings and cash flow follows premiums and claims (`isInsurer`, since 2026-11-23) |
| Housebuilders (industry "Residential Construction": Haseko, Sekisui House) | **DCF on earnings** (`dcf-earnings`, earnings basis always, `isHousebuilder`, since 2026-12-03): buying land and building homes for sale keeps free cash flow far below profit. They are also cyclical (§5.1a), so the earnings are the cycle-adjusted EPS with no growth of their own (1% after year 10) |
| Everyone else | **DCF** (§5.2–5.4) on free cash flow (`dcf-fcf`) or on earnings (`dcf-earnings`) |
| Statements in another currency than the price (ADRs) | **none**: per-share values would be wrong |
| Profitable, but operations lose money (operating margin ≤ 0 while net margin or EPS > 0), non-financials only | **none**: the profit is investment gains or one-offs (e.g. SoftBank Group), and valuing it would treat it as recurring (`hasNonOperatingEarnings`) |

Then the **sanity cap** (§5.6).

### 5.1a Cyclical companies ([`formulas/cyclical.ts`](../src/lib/formulas/cyclical.ts), since 2026-12-03)

Companies whose profits follow commodity prices or an industry cycle are valued so that **peak profits never enter the fair value** (Lynch's cyclical trap: at the top of the cycle the P/E looks lowest; Kioxia's forecast EPS was ¥3,383 against ¥347 a year earlier).

- **Which companies**: by Yahoo's *industry* name: Semiconductors, Semiconductor Equipment & Materials, Marine Shipping, Oil & Gas (E&P, Integrated, Refining & Marketing, Drilling, Equipment & Services), Thermal and Coking Coal, Steel, Other Industrial Metals & Mining, Copper, Aluminum, Chemicals (Yahoo's commodity group; "Specialty Chemicals" is not included), Paper & Paper Products, Building Materials, Residential Construction (condo and house builders: mortgage rates, land and building costs; added 2026-12-03, Haseko and Sekisui House), Airlines (travel demand, fuel and the yen; added 2026-12-03, ANA and JAL). Trading houses ("Conglomerates") and general contractors ("Engineering & Construction") are not included. **Also by ticker** (`CYCLICAL_TICKERS`, since 2026-12-09) where Yahoo files a cyclical business under another industry: **Mitsui Kinzoku** (5706.T, non-ferrous metals and smelting; Yahoo: "Conglomerates"; net profit ¥8.5bn → ¥91bn in three years, fair value ¥1,342 → ¥404, still WAIT). In the Nikkei 225 that is 35 stocks (Dec 2026).
- **EPS used** = the **lower** of trailing EPS (§2) and the **cycle average**: average annual net income of the latest fiscal years (since 2026-12-10 the annual report's 5-year table first, Yahoo's statements for the other years, §2.3.2) (at least **3**, at most **5** *(params `cyclical.minYears`, `cyclical.maxYears`)*) ÷ today's shares. The lower one, because Yahoo's 4–5 years are less than a full cycle and the average can itself be a peak (Mitsui OSK: average ¥1,233 from the 2022 container boom vs ¥804 today). With too few years: trailing EPS.
- **No forecasts**: analysts' estimates (this year and next) and Yahoo's quarterly growth are not used.
- **No growth of their own**: the projection starts at 0% (Graham's no-growth case; today's profits may be a peak) and fades to a terminal growth of **1%** *(param `dcf.cyclicalTerminalGrowth`, never above the normal long-run growth of §5.4; owner, 2026-12-09, ENGINE_SPEC 5ad option A)*: growth with the economy after the cycle, instead of shrinking in real terms forever. Was 0% in the terminal value too until 2026-12-09 (cyclicals' median fair value was 0.36× price; 0.41× after).
- The **sanity cap** (§5.6) and the bear/bull range (§5.7) use the same EPS and growth, so a peak can't come back through them.
- The verdict card says which earnings were used. Only the fair value changes; the scores still use the reported P/E, margins and EPS.
- At the bottom of a cycle (a loss, or earnings well below the average) this gives little or no fair value: the conservative side, accepted (owner, 2026-12-03). Until 2026-12-31 companies with large net debt valued on cash flow could get a very low value (Kobe Steel ¥127 on an earlier run, ¥328 the day before), because the debt was subtracted from a value that no longer grows; it is no longer subtracted (§5.4), and Kobe Steel's value is ¥1,780 (price ¥2,078, WAIT).

### 5.2 Cash flow to discount ([`formulas/dcfAdvanced.ts`](../src/lib/formulas/dcfAdvanced.ts) `selectCashFlowBase`)
Starts from **today's earning power**, not an average of past years (averaging undervalued companies whose profits just grew: MHI's 4-year FCF average was half its latest year).
- **Current EPS** (`currentEps`): trailing EPS, blended **half-and-half** with analysts' EPS estimate for the current fiscal year when at least **3** analysts cover the stock *(param `dcf.forecastMinAnalysts`)*. Estimate only, if there is no trailing EPS. Source: Yahoo `earningsTrend` "0y". **Not blended when the estimate looks like a one-off gain** (`oneOffForecast`, since 2026-12-02): above **2×** positive trailing EPS *(param `dcf.oneOffForecast.ratio`)* and not confirmed by next year's estimate (missing, or below **0.8×** this year's, *param `dcf.oneOffForecast.confirm`*). A recovery analysts expect to hold (¥23 → ¥140 → ¥205) still counts.
- **Current earnings** = current EPS × shares (latest annual net income if EPS is missing).
- **Cash conversion** (`cashConversion`) = sum of free cash flow ÷ sum of net income over the last **4** years that have both figures *(param `dcf.cashFlowYears`)*, matched by year. Without history: latest FCF ÷ current earnings. (Yahoo's single "TTM free cash flow" is not used when history exists: it was ~4× the annual figures for MHI.)
- If conversion is between **0.5 and 1.5** *(param `dcf.fcfToEarnings`)* → cash flow = current earnings × conversion, with conversion counted at most **1.0** *(param `dcf.maxCashConversion`)*: cash flow above earnings (working-capital swings, capex below depreciation) doesn't last (`fcf` basis).
- If conversion is **above 1.5** and FCF was **positive and at least net income in every one** of the last 4 matched years (at least **3** years, *param `dcf.persistentFcfYears`*) → cash flow = **average FCF** of those years, never above the latest year (`fcf` basis, `persistentFcf`, since 2026-11-25). Free cash flow above earnings year after year isn't a one-off swing but non-cash charges, mainly amortisation of acquired intangibles and impairments (Takeda after Shire: FCF ¥236–678B vs net income ¥108–317B and −¥152B). The earnings basis would cut it to roughly half of depressed earnings (Takeda ¥396 against a ¥7,353 price). The DCF result reports this as `persistentFcfPerShare`.
- Otherwise free cash flow is distorted (finance arms like Toyota's, big advance payments, heavy investment years) → cash flow = current earnings × payout (`earnings` basis), where payout = 1 − long-run growth ÷ ROE, at least **0.5** *(param `dcf.minPayout`)*. **When conversion is positive but below 0.5** (the company keeps reinvesting most of its profit, e.g. heavy capex every year), payout is at most the conversion itself (since 2026-11-25): no more of earnings is credited than actually became free cash. JX Advanced Metals: conversion 0.33, ROE 25.8% would have credited 88%. Negative conversion (finance arms) keeps the ROE payout. **But never below 40% of earnings** *(param `dcf.minConversionCredit`; 25% from 2026-12-09, 40% since 2026-12-10, ENGINE_SPEC 5ad option B: heavy investors such as NTT, the railways and the chemical makers do turn part of that investment into profit later, and 4 years can catch an investment peak)*: a conversion near zero is usually swings that cancel out, not a real rate. Dai Nippon Printing: FCF −24, −2, +60, −33 ¥bn against ¥411bn of profit gave 0.002 and a fair value of ¥10.58; with the floor ¥1,210 (price ¥2,518). Also lifted NTT, Shimizu, Sumitomo Pharma and 9 others; no verdict changed.
- **Owner earnings for growth reinvestors** (`growthReinvestor`, since 2026-12-03, ENGINE_SPEC 5x): the cap at conversion is **not** applied when the low conversion comes from investing for growth: over the latest 4 cash-flow years with both capital expenditure and depreciation (at least **3**), total capex ≥ **1.5×** total depreciation, and revenue grew at least **3% a year** from the first to the latest of those years (span ≥ 1.5 years) *(params `dcf.ownerEarnings`)*. Then payout = 1 − long-run growth ÷ ROE (at least 0.5) as above: only the reinvestment the assumed growth needs is charged, not the actual growth spending (Buffett's owner earnings charge upkeep, which depreciation approximates). Not for cyclical companies (§5.1a): their investment beyond upkeep is often peak-cycle capacity. Not for railways and utilities (Yahoo industries "Railroads", "Utilities - …", `chargesAllInvestment`, since 2026-12-04): their investment is dominated by long, regulated projects that earn nothing for years (JR Central's Chuo maglev), and their revenue growth after 2022 was mostly the post-COVID recovery. Reported as `dcfAnalysis.ownerEarnings`. McDonald's Japan: capex ¥40.8B vs depreciation ¥18.2B, revenue +5.8% a year, conversion 0.32 → fair value ¥2,214 → ¥5,480 (price ¥10,195). Depreciation = Yahoo's `depreciationAndAmortization` (cash-flow statement).
- **Free cash flow definition**: operating cash flow − capital expenditures, from the annual statements. Google Finance and Yahoo's quote field show *levered* free cash flow (S&P Capital IQ: also minus interest and other spending), so their figures differ (JX FY2026: +¥32.0B here vs −¥66.75B on Google). The Financials tab says so under the cash-flow table (`fcfNote`).
- If current earnings ≤ 0: 4-year average FCF if positive, else no DCF value.

### 5.3 Discount rate
- **Risk-free rate** (`riskFreeRateFor`): live 10-year yield of the stock's home market. Tokyo tickers → JGB 10Y (MoF; the last saved day when the file has none, §1.1); others → US 10Y (`^TNX`). Fallbacks *(param)*: Japan 2.9%, US 4.5%.
- **Beta**: our adjusted weekly beta against TOPIX or the S&P 500 (§2.1; Yahoo's only when ours can't be calculated), kept between **0.8** *(param `dcf.betaFloor`)* and **1.3** *(param `dcf.betaCap`, since 2026-12-10, ENGINE_SPEC 5ad option D; 3 before)*. The floor exists because many Japanese large caps show betas of 0.3–0.4, which would put the cost of equity near the bond yield. The cap exists because a 2-year weekly beta above 1.3 usually reflects one big move, and put the cost of equity at 9–10%, well above the ~7.5% the market implies (P11).
- **Cost of equity** (used as the discount rate; the company is treated as all-equity): `rf + beta × 5.5%` *(param `dcf.equityRiskPremium`)*, kept between 5% and 25%.

### 5.4 DCF projection (`runAdvancedDCF`)
- **Starting growth** (`estimateGrowthRate`), deliberately conservative:
  1. Inputs: FCF CAGR, revenue CAGR (both need ≥ 2 years between first and last point; revenue CAGR is **left out when one year's revenue is more than 1.5× the year before, or under 1/1.5** *(param `dcf.revenueJump`, `revenueJumps`, since 2026-12-09)*: an acquisition, a disposal or a change in what Yahoo counts as revenue, not organic growth — MS&AD ¥6.3tn → ¥13.1tn in one year counted as +25%; without it MS&AD went BUY → WAIT, fair value ¥9,487 → ¥8,045), Yahoo's EPS growth, **analysts' expected growth this year** (estimate ÷ trailing EPS − 1; needs ≥ 3 analysts and trailing EPS > 0), and **analysts' expected growth next year** (next-year estimate ÷ this-year estimate − 1, same analyst rule; Yahoo `earningsTrend` "+1y", since 2026-11-23) — catches declines analysts already model a year out, e.g. a patent expiry. The analyst input is the only forward-looking one: without it, TDK (EPS expected to fall ~23%) was projected at the maximum. When the current-year estimate is a one-off gain (`oneOffForecast`, above), neither analyst input nor Yahoo's EPS growth (which usually contains the same gain) is used. Yahoo's EPS growth is also absent when its EPS was overridden (§2).
  2. Each input is clipped to **−10% … +25%** *(param `dcf.growthInputClip`)*, so a one-off +97% year counts as +25%.
  3. Median of the clipped inputs. When the median itself is an input cut to +25% (`growthEstimate().cappedMedian`, reported as `growthCapped`, since 2026-12-09), the growth rests on figures too large to take at face value and the fair value counts as **less certain** (§6.2). NEC, Dec 2026: Yahoo showed 1 analyst so both analyst inputs dropped out, and FCF +67% a year (from a weak start year) and one quarter's +25% EPS jump outvoted revenue +2.6%.
  4. Pulled **halfway** back to long-run growth (3%) *(param `dcf.growthShrink` 0.5)*: starting growth = 3% + 0.5 × (median − 3%). High growth rarely persists, and the value should be conservative.
  5. 5% when there are no inputs. Finally kept between −5% and 15% *(param)*; after steps 2–4 the 15% limit is practically never reached.
- **Long-run growth**: 3% *(param `dcf.terminalGrowth`)*, but never above the risk-free rate.
- **10 years**: growth fades in a straight line from the starting rate (year 1) to long-run growth (year 10). Each year's cash flow is discounted at the cost of equity.
- **Terminal value** (Gordon): year-10 cash flow × (1 + long-run growth) ÷ (cost of equity − long-run growth), discounted to today.
- **Equity value** = PV of 10 years + PV of terminal value + **net cash** when the company has more cash than debt (cash − total debt; `netDebtForValue` on `netDebtOf`). **Debt is never subtracted** (since 2026-12-31, ENGINE_SPEC 5ae): the cash flows (net income × conversion, or free cash flow, which is after interest) are what is left for shareholders, and they are discounted at the cost of equity (§5.3), so the debt is already paid for in them; subtracting it as well counted it twice (ENEOS: ¥1,127 a share before the subtraction, ¥526 after it, price ¥1,264). On the **earnings** basis nothing is added or subtracted, because net income is already after interest (this also keeps a finance arm's debt and cash out). When the debt is unknown (§2), no cash is added.
  - Snapshot 2026-12-31 (Nikkei 225 with the database, so saved annual reports fed 214 stocks; same prices before and after): 52 fair values changed, all companies with more debt than cash: 48 rose and 4 got a value they lacked (Honda ¥813, Resonac ¥1,842, JFE ¥1,887, Nippon Steel ¥677, each below its price); none fell. **INPEX** (¥4,648 → ¥5,728, price ¥3,418) and **Shionogi** (¥4,774 → ¥5,134, price ¥3,335) went WAIT → BUY (BUY 4 → 6, none lost); NTN (¥686 → ¥936, price ¥375) now carries the too-good warning (§6.4a); ENEOS ¥672 → ¥1,272 (price ¥1,264) stays WAIT. On Yahoo's figures alone (no database) ENEOS went ¥526 → ¥1,127, and the same two went to BUY.
- **Per share** = equity value ÷ shares outstanding. No value if it is ≤ 0.
- The Financials tab shows a 5×5 sensitivity table (discount rate ±2 pt × growth ±2 pt).

### 5.5 Banks and insurers: P/B–ROE (`pbRoeFairValue`)
- Book value per share = latest shareholder equity (from annual statements) ÷ shares.
- ROE = the **lower** of the latest ROE (Yahoo, last 12 months) and average net income ÷ average equity over the last 4 annual statements (whichever exist). A one-off gain can't inflate the value (ORIX, Nov 2026: latest 19.7% vs 8.9% average); banks with genuinely rising ROE are valued slightly low.
- Fair P/B = (ROE − g) ÷ (cost of equity − g), with g = long-run growth (§5.4) and the cost of equity from §5.3, but with **one beta of 1.0 for every company on this method** *(param `dcf.pbRoeBeta`; owner, 2026-12-09, ENGINE_SPEC 5ad option C)* instead of its measured beta: cost of equity = rf + 5.5%, the market's own. Measured bank betas (often 1.2–1.5) made banks' cost of equity 9–10% and put them at a median 0.53× price; a single sector figure keeps banks consistent with each other (0.60× after; the rest of the gap is the lower-of ROE rule above while bank ROEs rise). Lenders with low measured betas get a higher cost of equity than before (Credit Saison 0.8 → 1.0: fair value ¥7,289 → ¥5,831).
- Fair value = book value per share × fair P/B. None if ROE ≤ g.

### 5.6 Sanity cap
Reference = current EPS (§5.2, trailing blended with the analyst estimate) × the sector's "fair" P/E (§6.1 benchmarks). When the DCF used persistent average FCF (§5.2), FCF per share replaces EPS here if it is higher, since accounting EPS understates earning power after amortisation (not for banks valued on P/B–ROE). If the method's value is above **1.5×** that *(param `dcf.sanityCap`)*, it is cut to 1.5× (`adjustment: 'capped'`). Values below the reference are kept: one-off gains can inflate EPS (SoftBank), and raising them would invent bargains. No cap when EPS ≤ 0.

The response returns `fairValueEstimate` with `method`, `modelValue` (before the cap), `multiplesValue`, `adjustment`, `bear`, `bull` and `unavailableReason`.

### 5.7 Bear and bull values
A range around the base value, so a single number isn't presented as certain. It is never turned into probabilities.
- **DCF methods:** from the sensitivity grid (§5.4). **Bear** = discount rate +1 pt and starting growth −2 pt; **bull** = discount rate −1 pt and growth +2 pt.
- **P/B–ROE (financials):** cost of equity +1 pt (bear) or −1 pt (bull).
- Both get the same sanity cap as the base value (§5.6), and bear ≤ base ≤ bull. A grid cell that isn't valid (e.g. discount rate ≤ long-run growth) gives no value.
- Shown under the fair value as "Range (bear – bull)". The bear value is the downside in the reward-to-risk gate (§6.4).

---

### 5.8 Growth the price implies (reverse DCF)
`solveImpliedGrowth` in [`formulas/dcfAdvanced.ts`](../src/lib/formulas/dcfAdvanced.ts): the same DCF as §5.4 run backwards — the starting growth rate (searched between −30% and +60% a year by bisection) at which the value per share equals today's price, with the same cash flow, discount rate, 10-year fade and terminal value. Returned as `dcfAnalysis.impliedGrowthRate` (and `impliedGrowthBound` when the price lies outside that range). Not computed for banks (P/B–ROE) or without a cash-flow base. Used by the expectations check (§6.4) and given to the AI research as context (§9).

### 5.9 When there is no fair value (`fairValueEstimate.noValueReason`, since 2026-12-09)
`estimateFairValue` returns `value: null` with one reason, checked in this order, and the card shows "No fair value" with a one-line explanation instead of a blank:

| Reason | When |
|---|---|
| `currency-mismatch` | Statements and price in different currencies (ADRs, §5.3) |
| `non-operating-earnings` | Operating margin ≤ 0 while the company reports a profit (P15, SoftBank); not applied to banks |
| `no-profit-or-cash` | Non-bank with no cash-flow base: earnings not positive and average free cash flow not positive (§5.2) |
| `roe-too-low` | Bank whose ROE (lower of latest and average, §5.5) is at or below long-run growth, or whose cost of equity is |
| `missing-data` | Shares outstanding, book value or ROE missing |

Until 2026-12-31 there was also `debt-exceeds-value` (net debt larger than the discounted cash flows). Debt is no longer subtracted (§5.4), so a cash-flow base always gives a positive value; Honda, Resonac, JFE and Nippon Steel, which had that reason, now have a fair value.

`unavailableReason` keeps only the first two (the deliberate ones); it still decides whether the investor lenses may use statement-based values. The reason changes nothing in the verdict: without a fair value a stock can't pass the BUY gates (§6.4) whatever the reason.

## 6. Verdict ([`scoring/verdictEngine.ts`](../src/lib/scoring/verdictEngine.ts) `generateVerdict`)

### 6.1 Sector benchmarks ([`benchmarks/industries.ts`](../src/lib/benchmarks/industries.ts))
Each sector has bands for P/E, P/S, operating margin, ROE and debt/equity. Lookup (`resolveSectorKey`): Yahoo **industry** first (e.g. "Auto Manufacturers" → Auto Manufacturing, "Banks…" → Banking, "Telecom…" → Telecom, "Drug Manufacturers"/"Biotechnology" → Pharma/Biotech, retail industries → Retail), then the exact sector, then a sector alias (Healthcare → Pharma/Biotech, Consumer Defensive/Cyclical → Consumer Goods), else defaults (P/E 12/20/35, ROE 8/15/25…). **Pharma** — industry "Drug Manufacturers…" (P/E 10/16/28, ROE 5/10/18, operating margin 5/15/25, D/E 0.3/0.8/1.5) is separate from biotech (`Pharma/Biotech`, P/E 15/25/50) since 2026-11-23: large drug makers face patent cliffs, so their fair multiple is moderate (Astellas' sanity cap went from 37× to 24× earnings). **Tech Hardware** — industries Electronic Components, Consumer Electronics, Computer Hardware, Communication Equipment, Scientific & Technical Instruments (P/E 10/18/30, ROE 5/10/15, operating margin 4/9/15, D/E 0.3/0.8/1.5) — and **Semiconductors** — industries starting with "Semiconductor" (P/E 12/22/40, ROE 8/14/22, operating margin 8/15/25, D/E 0.2/0.6/1.2) have their own sets since 2026-11-23, so hardware and chip makers aren't judged against software-like Technology bands. **Industrials** (P/E 10/16/28, ROE 5/10/15, operating margin 3/7/12, D/E 0.3/0.8/1.5) and **Basic Materials** (P/E 9/14/24, ROE 5/9/14, operating margin 4/9/15) have their own sets since 2026-10-25; Utilities, Real Estate and Communication Services (non-telecom) still use the defaults.

### 6.2 Sub-scores (each starts at 5, kept within 0–10)
**Financials** (quality of earnings)
| Input | Points |
|---|---|
| ROE | > sector good +1.5 · > average +0.5 · < poor −2 |
| Net margin | > sector good operating margin +1 · < poor −1.5 |
| Operating margin | > sector good +0.5 |
| Free cash flow | > 0 +1 · ≤ 0 −1.5 |

**Valuation**
| Input | Points |
|---|---|
| P/E | < sector cheap +2 · < fair +0.5 · > expensive −2 |
| P/S | < cheap +1.5 · > expensive −1.5 |
| PEG (§2: dividend-adjusted, growth ≥ 5% only) | < 1 +1.5 · > 2 −1 · none: 0 |
| Margin of safety vs fair value (§5) | see below |

When the profit doesn't come from operations (§5.1), P/E and PEG are skipped (and ROE and net margin in Financials): they are built on those one-off earnings.

Margin of safety (MoS) = (fair value − price) ÷ fair value, **minus the regime bonus** (§3.3) **and minus the uncertainty bonus**: +5 pt *(param `marginOfSafety.uncertaintyBonus`)* when the fair value is on the earnings basis or was capped (§5), the growth median rests on capped inputs (§5.4), the market is far more pessimistic than the model (§6.4), or 2+ core inputs are missing *(param `marginOfSafety.uncertainMissingInputs`)*. First matching step *(param `marginOfSafety`)*: > 40% +4 · > 25% +2.5 · > 10% +1 · < −30% −3 · < −10% −1.

**Health**
| Input | Points |
|---|---|
| Current ratio | > 2 +1.5 · > 1 +0.5 · ≤ 1 −2 |
| Debt/equity | < sector low +2 · < moderate +0.5 · > high −2 |

**Financials companies** (sector Financial Services: banks, insurers, leasing; since 2026-11-23). Their balance sheets are built on deposits and policy reserves, so:
- **Health** skips current ratio and debt/equity and uses capital strength instead: shareholder equity ÷ total assets ≥ **8%** +2, ≥ **5%** +1, < **3%** −2 *(param `health.bankEquityToAssets`)*. Japanese megabanks sit around 5%; insurers and leasing companies higher. Reasons: "Strong capital: equity is X% of assets" / "Thin capital…".
- **Financials** skips free cash flow (it swings with deposits and lending).
- Current ratio, debt/equity and free cash flow don't count as missing data for them; equity/assets does.

**Technical** (with price history)
| Input | Points |
|---|---|
| RSI | oversold +2 · overbought −1.5 |
| vs SMA 200 | above +1.5 · below −1.5 |
| vs SMA 50 | above +1 · below −0.5 |
| 52-week position | < 20 +1 · > 90 −1 |

Without price history (fallback; both the stock page and the screener now fetch it): beta 0–1.2 +1 · > 2 −1.5; EPS growth > 15% +2 · > 5% +0.5 · < 0 −2; revenue growth > 10% +1 · < 0 −1.

**Macro**: §3.4. **News**: §6.3.

### 6.3 News score ([`services/newsService.ts`](../src/lib/services/newsService.ts))
Each headline: +0.2 per bullish keyword, −0.2 per bearish keyword (e.g. "upgrade", "beat" vs "downgrade", "lawsuit"), kept within −1…+1. News score = (average + 1) × 5. No news → 5. English headlines only; a weak signal, hence the small weight.

### 6.4 Overall score and verdict
Overall = weighted average *(param `weights`)*: valuation **35%**, financials **20%**, health **20%**, technical **12%**, macro **7%**, news **6%**. It is **displayed** (owner decision ENGINE_SPEC §8.3), but since 2026-11-23 it **no longer decides the verdict**: the average squeezed scores toward 5, and a cheap stock usually has a falling trend, so BUY was practically unreachable (TDK: valuation 10, reward-to-risk 6.7 : 1, overall 7.0 → WAIT).

**Verdict gates** *(params `verdict.gates`, `verdict.avoidMax`, `verdict.minRewardToRisk`)*. Quality = average of the financials and health scores, one decimal (returned as `verdict.quality`).

| Verdict | Rule |
|---|---|
| **AVOID** | Quality **< 3**: a weak business. A sound business at a high price is **WAIT**, however low the overall score (owner, 2026-11-23, following §8.2: valuation failures cap at WAIT) |
| **BUY** | All of: quality **≥ 5.5**; valuation score **≥ 8**; a fair value exists (§5); reward ÷ risk **≥ 2** (below); **price at or under the Buy Below** (§6.5; since 2026-12-09, ENGINE_SPEC 5ac: the valuation score's discount steps alone let ANA, NEC, Nisshin Seifun and Astellas be BUY above their own Buy Below; all four became WAIT); **no data warning** (§6.4a); **no net loss in 2 or more of the last 5 years** when the annual report's 5-year table is saved (§2.3.2; since 2026-12-10) |
| **WAIT** | Everything else |

- **Market expectations check** *(param `expectations.gapPts` 0.06)*: gap = model's starting growth (§5.4) − growth the price implies (§5.8).
  - Gap ≥ **6 pt** (market far more pessimistic): the fair value counts as **uncertain** (extra 5% discount for BUY, §6.2) and the reasons say "The price implies X% growth a year; the model assumes Y%. The market may know something the numbers don't show (patents, guidance, regulation)". The AI research (§9) then looks for what that is.
  - Gap ≤ **−6 pt** (market far more optimistic): reason "The price already assumes X% growth a year … high expectations are priced in".
- **Falling-price warning** (`verdict.fallingKnife`; [`scoring/trend.ts`](../src/lib/scoring/trend.ts), rule since 2026-12-10, ENGINE_SPEC 5c step 3): a BUY whose price is **under both its 50-day and 200-day averages** stays BUY, and the card adds: "Good price, but still falling: the price is under its 50- and 200-day averages. You could buy in steps, or wait for the trend to turn." with a plan in steps (§11.2). Before 2026-12-10 the test was a technical score ≤ 4; that score adds +2 for an oversold RSI, so a steep fall could escape the warning. The trend informs timing only; it never changes the verdict. Snapshot 2026-12-10: the 2 BUYs are CyberAgent (flagged under both the old and the new test: price ¥1,286 under ¥1,298 and ¥1,334) and Astellas (above both averages, not flagged).
- **Reasons** explain a missed BUY: "Lost money in 2 of the last 5 years (annual reports) — WAIT instead of BUY" (§2.3.2), "Good price, but business quality X is below 5.5 — WAIT instead of BUY", "Upside vs downside is X : 1, below 2 : 1 — WAIT instead of BUY", "Price is above the Buy Below of X — WAIT instead of BUY", or "Weak business: quality X of 10 — AVOID".
- `verdict.buyMin` (7) and `verdict.avoidMax` (4) no longer decide the verdict; they are only the thresholds the confidence distance is measured from (§6.6).

**Reward-to-risk** *(param `verdict.minRewardToRisk` 2, `verdict.stopLossPct` 0.20 since 2026-12-10, 0.15 before)*:
- Reward = fair value − price. Risk = the **larger** of (price − bear value, §5.7) and the 20% stop-loss (price × 0.20): you risk at least your stop, even when the bear value is just under or above the price. So a BUY needs at least **40%** upside to fair value (2 × 20%; 30% with the old 15% stop).
- Rounded to one decimal, returned as `verdict.rewardToRisk`, shown in the reasons. No fair value → no ratio (and no BUY).

### 6.4a Data warnings ([`formulas/dataWarnings.ts`](../src/lib/formulas/dataWarnings.ts) `findDataWarnings`, since 2026-12-03)
A figure that looks wrong, or a fair value too far above the price, **blocks a BUY**: a stock that passes every other BUY gate is **WAIT**, with the reason "Passes every BUY check, but the data check found something to confirm (see data warnings) — WAIT instead of BUY until it is checked". Warnings only ever move BUY → WAIT; they never change WAIT or AVOID. Each warning also takes **10 points** off confidence *(param `dataWarnings.confidencePenalty`)*. They are returned in `verdict.dataWarnings`, listed in an amber box on the verdict card, and counted with a ⚠ next to the verdict in the screener.

| Warning | Rule |
|---|---|
| EPS sources far apart (`eps-sources`) | Our EPS (§2) and Yahoo's trailing EPS of **opposite sign**, or one more than **1.5×** the other *(param `dataWarnings.blockRatio`)*. Gaps between 10% (the display check, §2.1) and 1.5× don't block: they are mostly timing (our 12-month EPS includes the latest quarter, Yahoo's often not yet; ANA ¥380 vs ¥305) |
| Book value sources far apart (`book-value-sources`) | Same rule on P/B (ours = price ÷ statement equity per share) |
| Share count far apart (`shares-sources`) | Same rule on the statement share count vs the quote's (a split not yet in one of them, or a wrong count) |
| Profit mostly one-off (`one-off-profit`) | Unusual items after tax (Yahoo's `totalUnusualItems` − `taxEffectOfUnusualItems`: gains on sale of shares or land, impairments) **more than half** of net income *(param `dataWarnings.oneOffShare` 0.5)* over the same 12 months: the last four quarters when each reports both, otherwise the latest annual statement. Net income ≤ 0 or no unusual-items figure → no warning. Not "net income above operating income": that also flags recurring income from affiliates and interest (Toyota, the trading houses, Nintendo) |
| Free cash flow unknown (`fcf-unknown`) | Non-financials whose statements lack capital expenditure, so FCF is unknown (§2; JAL, JR West) |
| Too good to be true (`too-good`, since 2026-12-03, ENGINE_SPEC 5v) | The fair value the verdict uses (§5, after events) is **more than 2×** the price *(param `dataWarnings.maxFairValueToPrice`)*; exactly 2× passes. A bargain that large is rare; a data or model error is common (JAL +400% and Kioxia +142% were errors). Added inside the verdict engine, after the fair value is known; shown as "Fair value is X× the price … check before relying on it" |

The 10% display check (§2.1) still shows every smaller disagreement next to the key metrics.

### 6.4b Numbers that aren't numbers (since 2026-12-26, `finiteInputs` in [`verdictEngine.ts`](../src/lib/scoring/verdictEngine.ts))

A figure that comes back as NaN or ±infinity (a division by zero upstream, a broken field) counts as **missing**, the same as `null`: every ratio and score input, the technicals, the fair value, bear value, growth figures and the five-year median ROE are cleaned before any score is worked out, so such a figure is listed in `verdict.missingData` and stays neutral (§2). A price that isn't a positive number is never a BUY. The gates are written as "passes only if" (`price <= buy-below`, `reward-to-risk >= 2`, `quality >= limit`, `expectations < cap`), so a limit that isn't a number fails its gate instead of passing it. Before, a NaN compared false with everything and could slip through a gate written as "fails if". No verdict changed (snapshot 2026-12-25).

### 6.5 Suggested entry price
- With a fair value: fair value × (0.75 − regime bonus − uncertainty bonus). Neutral regime, certain value → 70%; neutral regime, uncertain value → 65%.
- Without: current price × 0.85.
- A BUY needs the price at or under this Buy Below (§6.4), so the card's verdict and its Buy Below never contradict each other.

### 6.5a Exit plan as price levels (`verdict.exitLevels`, since 2026-12-09, ENGINE_SPEC 5z option A)
The exit plan approved in ENGINE_SPEC §10.4.2, shown on the card under Buy Below whenever a fair value exists *(params `verdict.exitPlan`, `verdict.stopLossPct`)*:
- **Take-profit 1** = fair value: take **25%** of the position.
- **Take-profit 2** = fair value × **1.10**: take **half** of the rest.
- **The rest**: the user's own trailing stop (no level shown; set per position once positions exist, step 5b).
- **Stop-loss** = the decision price × **0.80** (the same 20% as the reward-to-risk gate, §6.4), **20%, checked on weekly closes** (since 2026-12-10, owner, after the stop comparison §13.1; 15% on daily closes before); the card says it is checked on weekly closes. Measured from the user's own entry once positions exist.
- The plan is for a buy at today's price, so it is shown only while the decision price is **under take-profit 1** (`exitPlanApplies` in [`utils/exitPlan.ts`](../src/utils/exitPlan.ts), since 2026-12-31). At or above it, both take-profit steps would sit at or under the buy price: the card shows a one-line note with take-profit 1 instead of the levels, and the simulator link leaves the sell price empty. Before, those levels were marked "reached", which read as if the user already held the stock (ENEOS: price ¥1,264, take-profit 1 ¥1,127). Display only; `verdict.exitLevels` is unchanged. The levels move with the fair value every day.
- Wording is levels and the user's own plan ("Your exit plan (price levels, not advice)"), never "sell now" (FIEA).

The engine only runs its own simple FCF DCF when the caller gives no fair value at all. The app always gives one (possibly "none"), so that fallback is for tests and backtests.

### 6.6 Confidence (0–100)
- Distance from the nearest threshold (4 or 7): 50 + 15 × distance, at most 95.
- Minus 5 per missing core input (ROE, net margin, operating margin, FCF, current ratio, debt/equity, revenue growth, EPS growth, and P/E when EPS > 0), and minus 10 per data warning (§6.4a), at least 20.
- Missing inputs are listed in `verdict.missingData`; an ADR adds "fair value (financials in a different currency)", and profit from outside operations adds "fair value (profit not from operations)".

### 6.7 Reasons
Plain-language bullets for and against, from the same inputs: strong ROE, positive FCF, PEG < 1, liquidity, EPS growth, MoS > 20% / > 40% or price > 20% above fair value, price below the suggested entry, high debt, low current ratio, high P/E, falling EPS, "Market caution: Buy Below is set an extra N% lower (already included)" when the regime bonus applies, "Fair value is less certain (…): Buy Below is set an extra 5% lower (already included)" when the uncertainty bonus applies (the brackets name every cause that applies: estimated from earnings or capped; growth rests on figures too large to take at face value, §5.4; the market far more pessimistic than the model, §6.4; key data missing). Both discounts are already in the Buy Below price, so a BUY can show them: it means the price cleared the larger discount, and "Profit comes from outside its operations…" for §5.1's no-value case (the "Strong ROE" reason is then skipped).

### 6.8 Split model: Quality / Value / Expectations and gates 0, 1, 1b, 4, 5 (since 2026-12-10, ENGINE_SPEC §10.3 step 7; **off**: `split.enabled: false`)
Built and tested, but not live: every verdict on the site, in the screener, the snapshot and the track record still comes from §6.4. It is turned on only when the owner approves it after reading the comparison (`SNAPSHOT_SPLIT=1 npm run snapshot` → `data/snapshots/split-comparison.md`; both models judge each stock on the same inputs, and the snapshot file itself stays on today's model so it remains a valid base). When on:

1. **Three scores, not one average** (ENGINE_SPEC §2.2): Quality = (Financials + Health) ÷ 2 (as in §6.4), Value = the Valuation sub-score (§6.2, incl. the margin of safety), and **Expectations** 0–10, starting at 5 (`expectationsScore`; high = the price already assumes good news, a risk for new buying, not "bullish"):
   - growth the price implies (§5.8 reverse DCF) minus the model's growth: ≥ 6 pt +3, ≥ 3 pt +1.5; ≤ −6 pt −2, ≤ −3 pt −1;
   - RSI overbought +1.5, oversold −1.5;
   - 52-week position above 90 +1, under 20 −1;
   - price more than 30% above its 200-day average +1.5, more than 20% under −1.
   Missing inputs leave it unchanged. The Technical, Macro and News sub-scores are still computed and shown but no longer enter the overall; macro acts only through the regime discount (§3.3).
2. **Overall** (display, not the decision) = 0.4 × Quality + 0.4 × Value + 0.2 × (10 − Expectations). Confidence's distance (§6.6) is measured from this overall.
3. **Gates in ENGINE_SPEC §3 order**, each can only lower the verdict; every gate that holds the verdict down is listed in `verdict.caps[]` as `{gate, to, reason}`:
   - **Gate 0, data:** free cash flow missing (not for financials), or 3 or more of P/E (only when EPS > 0), ROE, revenue growth, D/E and current ratio (the last two not for financials) missing → at most WAIT, confidence at most 50. Reason "Not enough data to judge (missing: …)".
   - **Gate 1, lasting weakness → AVOID** (narrowed by the owner 2026-12-10 after the first comparison): Japan filter gate 3 failed hard (D/E more than 3× the sector ceiling; [`japanFilter.ts`](../src/lib/scoring/japanFilter.ts)); Japan gate 4 failed hard (ROE under 3%) **and** the five-year median ROE from the annual reports (§2.3.2) is under 3% too *(`split.lowRoeMedian` 0.03)*; or negative free cash flow together with D/E above the sector's "high".
   - **Consolidated bank or card arm** (since 2026-12-25, [`financialArms.ts`](../src/lib/scoring/financialArms.ts), `FINANCIAL_ARMS`): for a company whose group accounts include a bank or card business, the deposits and card funding count as debt, so D/E overstates the company's own debt. For these companies a Japan gate 3 hard fail is gate 1b (at most WAIT, reason "… failed hard, but the debt includes a financial arm: …"), not gate 1, and the "negative free cash flow with high D/E" AVOID is skipped (a lender's cash flow moves with its loan book). The list today: Aeon 8267.T (Aeon Financial Service) and Rakuten 4755.T (Rakuten Bank, Rakuten Card). A company is added only after its annual report has been checked; the confirmed low-ROE AVOID still applies to them.
   - **Gate 1b, Japan hard fails that are not proof of a weak business → at most WAIT:** gate 1 (P/E) or 2 (PEG): the price can still fall, and AVOID is never given on price alone (ENGINE_SPEC §8.2); gate 4 (ROE under 3%) when the five-year median doesn't confirm it or there is no annual report; gate 5 (no dividend, with neither positive FCF nor growth); gate 6 (revenue down more than 5% in a year, how cyclicals behave; lasting losses are caught by the five-year record).
   - Gates 2 (quality), 3 (value, fair value, Buy Below), 6 (reward-to-risk), the five-year record (§2.3.2) and data warnings (§6.4a) work as in §6.4; with the split model on they are also listed in `caps`.
   - **Gate 4, risk-off market → a BUY needs a strong business** (since 2026-12-25, ENGINE_SPEC step 8; split model only): when the market regime (§3.3) is risk-off, a stock with Quality under **7.0** *(`split.riskOffQualityMin`, the `quality.strong` value proposed in ENGINE_SPEC §6; owner to confirm when turning the model on)* is at most WAIT. Reason "Market in risk-off: a BUY needs quality 7.0, this is 6.3". The regime's extra discount (§3.3) still applies on top. The other half of gate 4 (margin risk, ENGINE_SPEC §13) is not built.
   - **Gate 5, the price already assumes good news → at most WAIT** (since 2026-12-25, ENGINE_SPEC step 8; split model only): Expectations at or above **8.5** *(`split.expectationsCap`, proposed by Claude from the threshold table in point 8; owner to confirm when turning the model on)*. Reason "Expectations 9.0 of 10: the price already assumes good news". It caps none of today's BUYs (point 8). Adding the parameter changed the engine-version hash in the verdict log (a new `engine_versions` row), not a verdict.
4. Verdict log (DATABASE.md): the parameters, incl. `split.enabled`, are saved with the engine version, the blended overall goes in `score_overall`, and the gate reasons in `reasons_json`. Since 2026-12-25 the Quality and Expectations scores go in `score_quality` and `score_expectations`, and `caps` in `caps_json`; all three are null when the split model is off (the Value score is `score_valuation`).
5. **First comparison, 2026-12-10, before gate 1 was narrowed** (Nikkei 225, same inputs): today BUY 2 / WAIT 217 / AVOID 6, split BUY 2 / WAIT 182 / AVOID 41; 35 verdicts change, all WAIT → AVOID, all through gate 1. 19 of them only because of Japan gate 6 (revenue down more than 5% in a year), mostly cyclicals and companies with good quality scores: INPEX (Quality 7.5), Lasertec (8.8), MHI (7.0), JGC, Sumitomo Chemical, Mitsui Chemicals, JFE, NYK, Sompo, JPX, Kansai Electric. The other 16 fail ROE under 3% (Sony, Honda, Takeda, Mazda, Nikon, Rohm…) or D/E (Rakuten, Aeon). The Expectations score is 8 or more for 71 stocks (median 5.5), so a gate 5 at 8 would be far too wide. Gates per stock: 0 → 15, 1 → 40, 1b → 28.
6. **Second comparison, 2026-12-10, gate 1 narrowed:** split BUY 2 / WAIT 214 / AVOID 9; 3 verdicts change, all WAIT → AVOID: Takeda (ROE hard fail, five-year median ROE 2.1%), Rakuten (D/E hard fail, median ROE −18.5%, losses in 5 of 5 years) and Aeon (D/E hard fail; its debt includes its bank arm, Aeon Financial Service, so the D/E overstates the retailer's own debt: to check before the model goes live). Gates per stock: 0 → 15, 1 → 5, 1b → 61. Expectations unchanged (≥ 8: 71).
7. **Third comparison, 2026-12-25** (Nikkei 225, same inputs, saved filings on): today BUY 6 / WAIT 213 / AVOID 6, split BUY 6 / WAIT 211 / AVOID 8; 2 verdicts change, both WAIT → AVOID through gate 1: Rakuten (D/E hard fail, ROE hard fail, data warning) and Aeon (D/E hard fail; still its bank arm, a likely false alarm). Takeda no longer changes. Gates that hold stocks down under the split model: 3 (value) 208, 6 (reward-to-risk) 184, 2 (quality) 85, 1b 58, data warnings 46, 0 (data) 15, five-year record 12, 1 (AVOID) 4. Expectations: median 6, 79 stocks at 8 or more, 8 at 2 or less. **Owner decision 2026-12-25: keep the split model off** until step 8 designs gate 5 (the Expectations cap, which needs a threshold that fewer than 79 stocks reach): today it would change only two verdicts, one of them probably wrong.
8. **Gate 5 thresholds tried, 2026-12-25** (the split report's "Gate 5 (Expectations cap): candidate thresholds" section, `gate5Candidates`, thresholds `GATE5_CANDIDATES` 8 / 8.5 / 9 / 9.5): stocks at or above them 79 / 11 / 11 / 5. Many stocks sit exactly at 8, hence the drop to 11 at 8.5. **No threshold would cap any of the 6 split-model BUYs** (Astellas, CyberAgent, Fujikura, Toyota, Canon, MS&AD; their Expectations are 1–4). A BUY already needs a large discount to fair value (gate 3), and a price that cheap rarely implies much growth or sits far above its averages. So gate 5 is a safety net for a cheap stock whose price has run up, not a filter that changes today's verdicts.
9. **Financial arms, 2026-12-25** (`SNAPSHOT_TICKERS=8267.T,4755.T`, `SNAPSHOT_SPLIT=1`): both stocks WAIT under both models, no verdict changes against today's model. Aeon's false alarm is gone. Rakuten was also WAIT in that run: its ROE hard fail was not confirmed, because the run did not reach the database (no `DATABASE_URL`), so no saved annual report was read. Rakuten's report is saved (filed 2026-03-26, losses in 5 of 5 years, median ROE −18.5%); with the database connected it is AVOID (point 11). The third comparison (point 7) was probably run the same way, which is why Takeda didn't show there.
10. **Gate 4 at 7.0, 2026-12-25** (from the third comparison's Quality scores; the regime is not in the snapshot): the 6 split-model BUYs have Quality Fujikura 8.8, Astellas 7.5, Toyota 6.3, Canon 6.3, CyberAgent 6.0, MS&AD 5.5. **In a risk-off market 4 of the 6 would be WAIT** (all but Fujikura and Astellas). The saved demo data (2026-12-13) was taken in a risk-off market, so this is not a rare case: of the step 8 gates, this is the one that would change verdicts.
11. **Fourth comparison, 2026-12-25 evening** (Nikkei 225, database connected so the saved annual reports are used; gates 4 and 5 and the financial arms in): today BUY 6 / WAIT 213 / AVOID 6, split BUY 6 / WAIT 211 / AVOID 8; **2 verdicts change, both WAIT → AVOID through gate 1, each on a low ROE the five-year record confirms**: Takeda (median ROE 2.1%) and Rakuten (median −18.5%; its D/E fail counts only as 1b because of its bank and card arms). Aeon no longer changes. Gate 4 trips no stock (the market was not risk-off); gate 5 reaches 11 stocks and caps none of the 6 BUYs (Astellas, CyberAgent, Fujikura, Toyota, Canon, MS&AD). Gates per stock: 3 (value) 208, 6 (reward-to-risk) 184, 2 (quality) 85, 1b 59, data warnings 46, 0 (data) 15, five-year record 15, 5 (Expectations) 11, 1 (AVOID) 4. Run snapshots with `DATABASE_URL` set (`postgres://kabucheck:kabucheck@localhost:5433/kabucheck` locally): without it the saved filings are skipped and the results differ (Sompo's EPS ¥348 instead of the filing's ¥799).

---

## 7. Shown but not part of the verdict (yet)

**Japan 6-gate filter** ([`scoring/japanFilter.ts`](../src/lib/scoring/japanFilter.ts)), Tokyo tickers only, sector thresholds via the same lookup as §6.1:
| Gate | Hard fail | Soft fail |
|---|---|---|
| 1 P/E | > 2× sector ceiling | > ceiling |
| 2 PEG | (see file) | > ceiling |
| 3 Debt/equity | > 3× ceiling (net cash always passes) | > ceiling |
| 4 ROE | < 3% | < sector floor |
| 5 Shareholder return | no dividend and no FCF and no growth | yield < sector floor |
| 6 Revenue growth | < −5% | < sector floor |

Any hard fail → REJECT; any soft fail → INVESTIGATE; else ALL_PASS. Owner decision (ENGINE_SPEC §8.2) is to make it gate the verdict; not built yet.

**Investor lenses** (cards only; they don't change the verdict). **Card verdict = business fit + price** (`lensVerdict`, since 2026-12-03): **AVOID** when at most **1/3** of the card's checks pass *(param `lenses.weakFitShare`)*: not this investor's kind of business, at any price. **BUY** when at least **2/3** pass *(param `lenses.strongFitShare`)* **and** the price is at or below the card's buy-below. **WAIT** otherwise, or when the card has no buy-below. Before, the badge only counted checks (Kubota showed "AVOID" while trading under the card's buy-below). When the main fair value is unavailable (currency mismatch, non-operating profit), no card shows a value.
- **Buffett** ([`buffettScore.ts`](../src/lib/scoring/buffettScore.ts)): 6 checks: ROE above **15%** for US stocks, **10%** for Japanese stocks *(params `lenses.buffettRoeMin`, `lenses.buffettRoeMinJp`; TOPIX average ~9%, TSE target 8%)*, D/E < 0.5, EPS > 0, net margin > 10%, FCF > 0, operating margin > 15%. Its fair value **is the verdict's fair value** (§5), so the card can't contradict the headline; buy-below = **75%** of it *(param `lenses.buffettBuyBelowFactor`)*. Graham's intrinsic-value formula (EPS × (8.5 + 2g) × 4.4 ÷ bond yield) is not used; it was deleted 2026-11-30 (ENGINE_SPEC §10.5).
- **Graham** ([`grahamScore.ts`](../src/lib/scoring/grahamScore.ts)): "cheap and safe", with his 1940s–70s thresholds modernised (2026-12-03, ENGINE_SPEC §10.5). 6 checks: P/E below the **sector's fair P/E** (§6.1; was a fixed 15), P/B < 1.5, **net cash or current ratio > 1.5** *(param `lenses.grahamCurrentRatioMin`; was current ratio > 2)*, EPS > 0, **a profit in each of the last 4 annual statements** *(param `lenses.grahamStableYears`; earnings stability, new)*, pays dividends. Bonus check, listed and counted as passed **only when it applies**: P/B < 1 with ROE ≥ **8%** *(param `lenses.tseRoeMin`)*, the situation the TSE has asked companies to fix since 2023. Fair value **and buy-below** = Graham number √(22.5 × EPS × book value per share), his maximum price (P/E 15 × P/B 1.5); book value per share = shareholder equity ÷ shares (price ÷ P/B if equity is missing). Until 2026-12-03 buy-below was the lower of that and 80% of today's price, which the price could never reach.
- **Lynch** ([`lynchScore.ts`](../src/lib/scoring/lynchScore.ts)): 5 checks (PEG < 1, D/E < 0.33, EPS growth > 0, P/E < EPS growth, FCF > 0), all on sustainable growth (§2); the EPS growth check also shows the latest quarter vs a year ago. Fair value = EPS × growth (fair P/E = growth rate), with growth counted at most **25%** *(param `lynch.maxGrowthPct`)*; **no fair value below 5% growth** (slow grower; the card says the method doesn't apply). Buy-below = the Lynch fair value; verdict by the card rule above. Lynch category (slow grower < 5%, stalwart 5–12%, fast grower ≥ 12%) uses the same growth.

All three lens fair values are hidden when the verdict has none on purpose (ADR currency mismatch, or profit not from operations).

**AI summary** ([`services/claudeService.ts`](../src/lib/services/claudeService.ts)): written by Claude from the numbers above, in the user's language. Skipped without `ANTHROPIC_API_KEY`. It never changes a score. Rules, cache and caps: §7.5.

---

### 7.1 What moves this company ([`drivers/companyDrivers.ts`](../src/lib/drivers/companyDrivers.ts), since 2026-12-10, ENGINE_SPEC 5s)

A card on the verdict page lists the **outside factors that tend to raise or cut the company's profit**, each with its direction and a one-line reason, so the reader knows what news to watch. **Display only**: no score, no verdict, no fair value. Worded as risk factors, never as advice (FIEA). Hidden when no profile matches.

1. **Profile** (`DRIVER_PROFILES`, checked in order, first match wins): Yahoo's **industry** against each profile's pattern, then Yahoo's **sector**. 20 profiles: banks, insurers, credit and brokers, real estate, construction and builders, railways, airlines, shipping and logistics, utilities, trading houses, oil and gas, autos, semiconductors, machinery, electronics and software, materials (chemicals, steel, paper, glass, rubber, cement, textiles), pharma and medical, telecom, retail and leisure, food and household goods. On the 2026-12-10 snapshot the industry alone matched 214 of 225 Nikkei stocks; the rest (advertising, internet, consulting, exchanges and a few others) have no card.
2. **Factors** are events phrased one way round: the yen weakens, Japanese rates rise, US rates rise, oil and LNG rise, material costs rise, commodity prices rise, China slows, companies worldwide invest more, the chip cycle turns up, spending in Japan rises, more visitors come to Japan, wages and labour shortages rise, stock markets fall, natural disasters, drug price cuts, tighter overtime rules (the 2024 cap for construction and logistics), price regulation, US tariffs, world trade grows. Each profile row says **helps** or **hurts** and why; e.g. a weaker yen helps exporters (autos, machinery, electronics, pharma, trading houses) and hurts builders (imported materials), airlines (fuel in dollars), utilities (imported fuel), retail and food (imported goods).
3. **Company check**: debt ÷ equity above **1.0** (`HIGH_DEBT_TO_EQUITY`) adds "Japanese rates rise → hurts: interest costs" when the profile doesn't already list rates, except for banks, insurers and credit companies (deposits and policy money aren't ordinary debt).

4. **Measured yen sensitivity** (since 2026-12-25, 5s option 3; [`drivers/yenSensitivity.ts`](../src/lib/drivers/yenSensitivity.ts)), Tokyo stocks only: weekly returns (last close of each week, consecutive weeks only) over the last **104 weeks** *(`YEN_WEEKS`)*, regressed on TOPIX (1306.T) and USD/JPY (`JPY=X`, fetched with the index prices, cached 6 hours): stock = a + b·TOPIX + c·USDJPY. **c** = the stock's move for a 1% weaker yen **apart from the market's own move** (a weak yen also lifts TOPIX, so a plain correlation would credit every stock with it). The card states c as a percentage ("moved +0.46% on average") with a up or down icon when |t| ≥ **2** *(`YEN_MIN_T`)*, otherwise "no clear link"; nothing with fewer than **80** weekly returns *(`YEN_MIN_WEEKS`)*. Display only, beside the fixed table, which it can contradict for one company. Checked 2026-12-25: Kansai Electric −0.62% (t −2.0, shown as hurts), Honda +0.46% (t 1.5), Nitori −0.65% (t −1.6), Toyota +0.16%, MUFG +0.22%, NTT −0.10% (all "no clear link"): directions match the table, but over two years the yen explains little beyond the market for most stocks.

Not built yet: company detail from the AI research (5s option 2: export share, floating-rate debt, order backlog), and measured sensitivity to the JGB yield (Yahoo has no reliable JGB series).

### 7.2 Stock check page: what the panel and cards show (since 2026-12-13, #24)

Display only: none of these rules changes a score, a fair value or a verdict.

**One-line summary under the verdict** ([`features/verdict/utils.ts`](../src/features/verdict/utils.ts) `verdictSummary`). Built by a fixed rule from values the verdict already has, never by the AI, so the same stock on the same close always reads the same:
1. **Price vs fair value**: gap = round((decision price ÷ fair value − 1) × 100). Above 0 → "the price is N% above our fair value", below 0 → "N% below", 0 → "at our fair value". No fair value (§5.9) → "there is no fair value for this stock".
2. **Trend**: price against the 50- and 200-day averages (§4): over both → up, under both → down, one of each → mixed; either missing → not mentioned.
3. **Quality**: the mean of the financials and health sub-scores (§6.2): **≥ 7** strong, **≥ 5** fine, below 5 weak (`SUMMARY_QUALITY`).
4. **Where the problem is**: price above fair value and quality not weak → "the price is the problem"; quality weak and price at or below fair value → "the business is the problem, not the price"; otherwise nothing more.

Example (7011.T, 2026-12-11): ¥3,017 vs ¥1,785 → "The price is 69% above our fair value, and the trend is down. Quality is strong; the price is the problem."

**Price vs value bar** (`valueBar`): one scale from 90% of the lowest to 110% of the highest of buy-below, bear, fair value, bull and price; green up to buy-below, yellow up to fair value, red above; the bear–bull range as a band, a tick at fair value, a circle at the price.

**Exit plan**: the levels of §6.5a while the decision price is under take-profit 1; at or over it, one line instead: the price is already above take-profit 1 (the fair value), so the plan doesn't fit a buy at today's price (`exitPlanApplies`, since 2026-12-31; until then such levels were marked **Reached**). The stop-loss row shows its distance under the decision price, rounded to a whole percent.

**Investor lens cards** (Overview tab, `InvestorLensCard`): each card shows the lens's own verdict (`lensVerdict`, §7) as a BUY / WAIT / AVOID badge, and "N of M checks" beside the lens's focus, then each check with its value, then the lens's fair value and buy-below. The badge and the count were lost by accident with the two-column layout (#38, 2026-12-13; the engine kept computing them) and are back since 2026-12-31. A lens verdict is that investor's view only; the verdict at the top comes from the gates (§6.4), so the two can differ (ENEOS: Graham BUY, verdict WAIT).

**Analysts** ([`services/yahooFinance.ts`](../src/lib/services/yahooFinance.ts)): Yahoo's count of price targets and its count of ratings can differ (7011.T: 16 targets, 17 ratings). The card shows one number, the **ratings total** (strong buy + buy + hold + sell + strong sell), and Yahoo's target count only when there are no ratings (`analystCount`). Yahoo's rating key (`strong_buy`, `underperform` …) is shown as a translated label (`analystRatingKey`); an unknown key shows no label.

**Split model on the Why this verdict tab** (`SplitModelCard`, since 2026-12-25; shown only when the verdict carries `split`, so hidden while `split.enabled` is off): Quality, Value and Expectations as bars (Expectations coloured the other way round: high is a risk for new buying), the blended overall with its weights from `split.weights` (§6.8 point 2) and a note that the verdict comes from the gates, then every entry of `verdict.caps` with the highest verdict it allows, a short gate name (`CAP_GATE_KEY`) and the engine's reason. The six-weight formula of today's overall is hidden on such a verdict, since the overall shown is the blended one.

**Financial statements** (`StatementTable`): one column per period, **newest first** (since 2026-12-25, #31), so on a phone the latest year is the one in view and older years are a sideways scroll away; a period Yahoo gives without figures shows a dash. **Price levels** (Why this verdict) are shown as money in the stock's currency (¥5,430), like every other price on the page.

**Price chart**: 50- and 200-day averages of the close, computed over the whole ~5-year history before the range is cut (so a 1M chart still has both lines), empty until 50 / 200 closes exist (`withAverages` in [`chart.ts`](../src/features/verdict/chart.ts)); the fair value as a dashed line. Since 2026-12-24 (#37), display only, no verdict changes:
- **Periods** 1M (30 days), 6M (180), YTD (from 1 January, UTC date), 1Y (365), 5Y, MAX (the whole history Yahoo gives, ~5 years); 1Y on open. No 1D / 5D (the chart has daily closes only; owner, 2026-12-24).
- **Lines on / off**: each legend item (Price, 50-day average, 200-day average, Fair value) is a button that shows or hides its line; the last line on can't be turned off (`toggleLine`). The choice is kept while moving between stocks (`state/chartStore.ts`, this tab only, not saved).
- **Price axis** fits only the lines that are on (`visibleExtent`), so hiding the fair value (7203: ¥5,430) stops it squashing the price. Ticks on round steps of 1, 2, 2.5 or 5 × a power of ten, about 5 of them, the axis running from the first to the last tick, never below zero (`niceTicks`); labels as full numbers (¥3,000, $230) with only the decimals the step needs (`stepDecimals`).
- **Change above the chart**: last close − first close of the period, in money and percent (1 decimal), with an up / down arrow, a + / − sign and a screen-reader word, so colour is never the only signal.
- **Start line**: dotted line at the period's first close with its value; **last price**: a dot on the last close. Both only while the price line is on.
- **Hover / tap / keyboard** (Recharts `accessibilityLayer`: arrow keys move along the days): the date, every line that is on, and the change from the start of the period.

**DCF card**: margin of safety is already a percent (§5) and is shown as one (−69.0%, not −6900%). The note under the table says whether every cell of the sensitivity table is below, above, or on both sides of the decision price.

**Money format**: amounts are always written in one locale (`en-US`, [`utils/format.ts`](../src/utils/format.ts)), so ¥ is the same sign in every browser and the server and browser agree (a Japanese browser would write the full-width ￥).

**AI summary failed**: the stock response sets `aiNarrativeFailed` when an Anthropic key is set but no summary came back; the page then says the summary is unavailable and that the verdict doesn't depend on it. Without a key the card is simply not shown.

### 7.3 How it works page (since 2026-12-13, #26, [`explain/workedExample.ts`](../src/lib/explain/workedExample.ts))

Display only: the page explains the rules of this document and changes nothing. `/how-it-works` shows the eight steps of 04 Screen Transitions (sources §2.3.1/§2.4, six scores §6.4, the BUY gates §6.4, fair value and Buy Below §5/§6.5, exit plan §6.5a, confidence §6.6, investor lenses (`lensVerdict`), the user's rules §11), each with a worked example on the **saved check of 7011.T** (§1.2), read on the server.

- **Nothing typed by hand:** every weight, threshold and formula on the page comes from `DEFAULT_ENGINE_PARAMS`, `DEFAULT_USER_RULES` and `AGREE_WITHIN` (`explainedRules`); every example number from the saved verdict (`buildWorkedExample`). Changing a param changes the page.
- **Gate results** are not returned by the engine; the page reads them back from the saved verdict with the engine's own tests ([`explain/buyChecks.ts`](../src/lib/explain/buyChecks.ts) `buyChecks`): quality ≥ `gates.qualityMin`, valuation ≥ `gates.valueBuyMin`, a fair value, reward-to-risk ≥ `minRewardToRisk`, price ≤ Buy Below, no data warning, five-year record passes (not judged counts as passed). `gatesMatchVerdict` is tested on every saved stock: BUY exactly when all pass, AVOID only under `gates.weakQualityMax`.
- **Buy Below shown as** fair × (0.75 − market caution − uncertainty): market caution = the saved regime's bonus, uncertainty = what is left of Buy Below ÷ fair (0 or 0.05).
- **Exit plan** example: the levels are always listed, to show the formula; when the saved price is at or over take-profit 1, the stock check's note follows them (§6.5a). No "reached" mark since 2026-12-31.
- **Confidence** shows the distance to the nearer of 4 and 7, missing figures and warnings, as in §6.6.
- "Show formulas" is off at first. A notice says the rules are under review (split model, §6.8) and links to the dated decisions on the docs site.
- Without the saved file the steps still show their rules, with a note instead of the example.
- **Stock check's How it works tab** (same change): the same seven BUY checks with that stock's pass or fail and the number each looked at, how many fail, and a link "Read the full explanation" to the page. The checks are shown only when `gatesMatchVerdict` agrees with the verdict (always, while the split model is off). The tab's older text (score table, lens and model descriptions) is gone: the lens descriptions no longer matched the lens rules.

### 7.4 Value measures (since 2026-12-25, ENGINE_SPEC §10.5 item 3, [`formulas/valueMeasures.ts`](../src/lib/formulas/valueMeasures.ts))

Display only: a card on the stock check's Financials tab (`ValueMeasuresCard`, under Key metrics); no score, gate or fair value uses them until a backtest supports it (§10.5 rules). `valueMeasures` in the stock response. Saved demo data from before 2026-12-25 has none; `withValueMeasures` (`demo/savedData.ts`) fills them in on read from the figures saved with the stock, both in the stock route's fallback and in the end-to-end fixtures, so the saved verdict is unchanged and the card shows in demo mode.

- **Free cash flow yield** = free cash flow (§2, operating cash flow − capex) ÷ market value (price × shares).
- **EV / operating profit** = (market value + total debt − cash, from the completed balance sheet) ÷ operating profit over 12 months (four quarters, else the latest year; `twelveMonths`). None when operating profit is zero or negative. It counts every debt on the group balance sheet, so a company with a finance arm looks dearer than its business is (Toyota 17.8 on 2026-12-25, with Toyota Financial Services' debt in).
- Both are skipped for banks and insurers (debt is what they lend out) and when the statements are in another currency than the price (ADRs).
- **Usual P/E** = the median of each fiscal year's P/E at its year end: the last close on or up to 10 days before the period end × today's shares ÷ that year's net income (Yahoo's annual rows have no EPS). Closes are split-adjusted, so splits don't break it; large buybacks since then make older years a few percent off. Years with a loss or no close are left out; at least **3** years (`PE_HISTORY_MIN_YEARS`), so 4 years with Yahoo's annual rows. **P/E vs its usual** = today's P/E ÷ usual − 1. Not for ADRs.
- **P/B under 1** (Tokyo stocks): a note that the Tokyo Stock Exchange asks companies trading under book value to explain how they will raise it (March 2023 request), which can lead to higher dividends or buybacks.
- **Live check, 2026-12-25:** Canon FCF yield 5.1%, EV/EBIT 10.5, usual P/E 11.5 (today 12.1, +5%); Astellas 9.9%, 10.0, usual 42.7 (today 12.5: past years' profits were low); Nippon Steel P/B 0.64 (note shown), usual P/E 8.3; MUFG usual P/E 11.9, no FCF yield or EV/EBIT; AAPL 2.7%, 32.0, usual 34.6; SoftBank Group negative FCF yield, no EV/EBIT, no usual P/E.
- Not built: P/E against the sector (the sector bands already cover it in §6.2), and more than 4 years (EDINET's five-year table has net income, but no year-end prices before our 5-year price history).

---

### 7.5 AI summary (since 2026-12-26, [`narrative/`](../src/lib/narrative/))

The short summary next to the verdict ("Why this verdict"). It describes what the model found; it never decides or changes anything.

- **Model:** `ANTHROPIC_MODEL`, by default **Claude Haiku 5.5** (`claude-haiku-5-5`), effort `low` (left out for a model that doesn't take it; Haiku 5.5 thinks adaptively by default), at most **1,024** output tokens (`NARRATIVE_MAX_TOKENS`), one try of at most **10 s** (`NARRATIVE_TIMEOUT_MS`, no retries: the page waits for it). Language from `?lang=` (en, ja, pt; anything else is English).
- **Written from** the finished analysis only, never from anything the visitor typed: name, sector, the decision price (§1.1), verdict, score, confidence, fair value, buy-below level, key ratios, the top reasons, market figures and at most 3 news headlines. Names and headlines are cut to one line without control characters, and the headlines are marked as untrusted outside data the model must not follow ([`narrative/prompt.ts`](../src/lib/narrative/prompt.ts)).
- **Rules it is written under** (the same text for every stock): 3 to 5 sentences of prose; describe, never advise (no buy, sell, hold, wait or consider, nothing about timing, the reader is never addressed); only the figures given, no targets or forecasts of its own, no promised returns; the fair value is "the model's fair value estimate", the suggested buy price "the model's buy-below level"; the verdict in the page's own words.
- **Advice wording check** ([`narrative/adviceWording.ts`](../src/lib/narrative/adviceWording.ts), FIEA): a summary that contains any of the listed phrases in English, Japanese or Portuguese (buy now, you should, recommend, 推奨, 買い時, おすすめ, 〜すべき, recomendo, você deveria, price target, guaranteed …) is not shown at all. The list is deliberately broad: a false hit only hides one summary.
- **Reuse:** the same stock, language, decision-price date, verdict and score (one decimal) get the same summary for **12 hours** *(`NARRATIVE_CACHE_HOURS`)*, at most 500 kept per server instance; one call at a time per key (a second page load waits for the same call). A summary withheld for its wording, or a model refusal, is remembered too, so it isn't paid for again until the cache expires.
- **Caps a day (UTC)**, across every stock and language: **300** calls *(`NARRATIVE_DAILY_MAX_CALLS`)* and **US$0.50** *(`NARRATIVE_DAILY_BUDGET_USD`)*, counted in `api_usage` as `narrative` (separate from research, §9), or on the server instance when there is no database. Over a cap: no summary. `NARRATIVE_ENABLED=false` turns it off. A failed call is counted at the most it could have cost (about 1,500 input and 1,024 output tokens).
- **On the page:** with no key the card isn't shown; over the cap, withheld or failed, the page says the summary is unavailable and that the verdict doesn't depend on it (`aiNarrativeFailed`, §7.2).

### 7.6 Company names on a page in Japanese (since 2026-12-31, [`utils/companyName.ts`](../src/utils/companyName.ts))

Display only. On a page in Japanese, a Nikkei 225 company is shown by its Japanese name from EDINET's company list ([`search/japaneseNames.ts`](../src/lib/search/japaneseNames.ts), §1.3): トヨタ自動車 7203 rather than Toyota Motor Corporation 7203 (`companyName`). That holds for the stock check's header, the screener's table and basket, Home's scan cards and Try chips, the stock being checked under Home's search, the worked example on How it works (7011 三菱重工業) and the search boxes' suggestions. US companies and Tokyo stocks outside the Nikkei 225 keep the name they come with, and pages in English or Portuguese keep the English names. The page picks the name by ticker, so the saved data and the API's answers are unchanged; the list (225 names with their readings, about 4 KB gzipped) is sent to the browser, like the Nikkei 225 list itself.

The screener's filter box finds a company by either name (`filterResults` in [`features/screener/utils.ts`](../src/features/screener/utils.ts)): part of the English name or of the ticker (any case), part of the Japanese name, or the start of its reading. Japanese is compared as the search compares it (`japaneseKey` in [`utils/search.ts`](../src/utils/search.ts), §1.3): hiragana as katakana, full and half width alike, small kana as full-size ones, 髙 as 高, and no ー, spaces or punctuation. So `とよた` finds トヨタ自動車 and 豊田通商 (トヨタツウショウ), `ほんだ` 本田技研工業 and `高島屋` 髙島屋; a reading counts from its start only, as in the search (`じどうしゃ` finds nothing). Until 2026-12-31 every page showed the English names, and the filter compared the English name and the ticker only.

## 8. Verdict log (database)

Every verdict is recorded so it can be judged later on what was known at the time (ENGINE_SPEC §10, principle 7). Tables: [DATABASE.md](DATABASE.md). Code: [`src/lib/db/verdictLog.ts`](../src/lib/db/verdictLog.ts), schema in [`src/lib/db/schema.ts`](../src/lib/db/schema.ts).

- **Storage:** Postgres 17 at `DATABASE_URL` (since 2026-12-25; before that a SQLite file, `data/kabucheck.db`): locally in Docker (`npm run db:up`), on the live site Neon (not connected yet; `npm run db:push` copies the local data across, DATABASE.md §5). Engine, types and setup: [DATABASE.md §5](DATABASE.md). Without `DATABASE_URL` the app runs with no database.
- **Append-only:** a verdict is never changed or deleted. Database triggers refuse `UPDATE` and `DELETE` on `verdicts`.
- **What is recorded per verdict:** stock, time, price and its date, source (`full` analysis or `screener`; same analysis, saved AI research only), verdict, overall and six sub-scores, confidence, fair value with bear/bull, method and note (capped, ADR, non-operating earnings), suggested buy price, reward-to-risk, market regime and its extra discount, missing data, reasons; and in a separate table the raw inputs (financials, balance sheet, DCF, technicals, macro) as JSON.
- **Engine version:** the full parameter set the verdict was made with is hashed (SHA-256, first 16 hex characters; `logVerdict` takes the parameters, `DEFAULT_ENGINE_PARAMS` unless a run passes others). Verdicts made with identical parameters share one `engine_versions` row; any parameter change creates a new one, so every verdict says which rules produced it. A rule changed in code rather than in a number (a formula, a gate, a data rule) counts too: the parameters carry **`rulesVersion`**, the date of the last such change, set with every change that can alter a verdict (since 2026-12-31: `2026-12-31b`: debt no longer subtracted, §5.4, and the last saved JGB yield when the Ministry's file has none, §1.1). Until then only the numbers counted, so a rule changed in code kept the version it had. Each version also saves the code it first ran on (`app_version`, [`appVersion.ts`](../src/lib/appVersion.ts)): the commit Vercel built, else the local commit, with `+changes` when tracked files differ from it; empty before 2026-12-31.
- **When:** every full analysis (`source = full`) and every screener row (`source = screener`) since 2026-11-23. Saving never blocks or breaks a response: the stock page saves after the response is sent (Next.js `after`), the screener before it moves to the next stock; if the database can't be reached, the app works without it.
- The raw inputs also hold the research used (§9) in `research_json`.

---

## 9. AI company research

Since 2026-11-23 (owner decision; ENGINE_SPEC §11). The model's numbers can't see things like a patent expiry, but the market can. The app asks Claude to research known events, with sources, and turns them into numbers by fixed rules. **The AI never decides the verdict.**

### 9.1 When research runs ([`research/getResearch.ts`](../src/lib/research/getResearch.ts))
- **Stock page only.** The screener never starts research; it uses saved research when there is some (free).
- **Saved research younger than 7 days is reused** (no cost) *(env `RESEARCH_MAX_AGE_DAYS`)*.
- **Off without `ANTHROPIC_API_KEY`** (or with `RESEARCH_ENABLED=false`); older saved research is still shown.
- **Budget guard, checked before every call**, in UTC days/months, over research calls only (`api_usage.purpose = research`; the AI summary has its own caps, §7.5). Every call is written to `api_usage` at **$0.50** before it starts and corrected to its real cost when it ends (`settleUsage`, since 2026-12-26), so a call still running, or cut off on the way, is already counted: daily spend < **$1** *(`RESEARCH_DAILY_BUDGET_USD`)*, monthly < **$10** *(`RESEARCH_MONTHLY_BUDGET_USD`)*, calls today < **20** *(`RESEARCH_DAILY_MAX_CALLS`)*. Otherwise status `budget` and the last saved result. The check and the "research started" mark run one request at a time (since 2026-12-25, when the database became asynchronous), so two pages opened together can't both pass it and pay twice.
- One research per stock at a time (a second page load waits for the same call).
- The page waits up to **45 s** *(`RESEARCH_WAIT_MS`)*; after that it shows "researching…" (status `pending`) and the result is saved for the next load. The call still running is handed to Next's `after()` (since 2026-12-26), so the server keeps it going after the response; on Vercel, work left running after a response can otherwise be frozen, and the paid call lost.
- **A database that fails after start-up** doesn't fail the stock check (since 2026-12-26): the research step is caught, its status is `error`, and the verdict goes on without research.

### 9.2 The research call ([`research/researchService.ts`](../src/lib/research/researchService.ts))
- Model **Claude Opus 5.5** (`claude-opus-5-5`) *(env `RESEARCH_MODEL`)*, effort `medium`, server-side fallbacks on (if the model declines, the API answers with a fallback model in the same call).
- Tools: Claude's **web search** (at most 5 searches) and a strict `report_research` tool whose schema defines the answer.
- Input: company, industry, EPS (trailing, this year's and next year's estimates), the model's growth and the growth the price implies (§5.8).
- Instructions: find known or scheduled events in the next 5 years that can materially change earnings (patent/exclusivity expiries, launches and approvals, guidance changes, regulation, litigation, M&A, share issuance, management changes, major contracts), in Japanese and English sources (IR, 決算短信, 有価証券報告書 「事業等のリスク」, TDnet/EDINET, reputable news); give an earnings impact only when sources support it; every event needs a source URL.
- **Source check:** an event whose URL isn't among the pages the search actually retrieved is **dropped** (counted in `droppedUnsourced`). Impacts are clamped to ±90%.
- Each event: type, title, expected year, direction, earnings impact %, confidence (high/medium/low), whether analysts' 1–2 year estimates already include it, source URL and title.
- Cost: from the token usage the API returns, at $4 / $20 per million input/output tokens (Opus 5.5; table in [`research/pricing.ts`](../src/lib/research/pricing.ts)) plus $0.01 per web search (to confirm on the pricing page). A failed call is counted at $0.50.

### 9.3 How events change the numbers ([`research/eventAdjustment.ts`](../src/lib/research/eventAdjustment.ts))
- **Applied** only if: negative, sized, confidence high or medium, not already in analyst estimates, and within 5 years (or year unknown).
- Each applied event is treated as a **permanent earnings drop starting in its year**: value removed = |impact| × (1 + discount rate)^−(years away). Several events multiply; the value never drops below 20% of the model value.
- **Bear value** takes the whole shock at once: bear × (1 + total impact), total capped at −80%; bear ≤ value ≤ bull is kept.
- **Positive events never raise the value** (conservative); likely ones are listed as "Possible upside … not counted in the fair value".
- Total impact ≤ **−20%** → the fair value counts as **uncertain** (extra 5% discount for BUY).
- Reasons: "Known event: {title} ({year}), about {impact}% of earnings — fair value lowered {n}% (source: …)".
- Screen: "Known events (AI research)" card on the Overview tab lists every event with its source link and marks those that lowered the fair value.

### 9.4 Storage
Saved in `company_research`; every paid call (successful or failed) in `api_usage` with tokens, searches and cost (DATABASE.md).

## 10. Verdict snapshot ([`snapshot/verdictSnapshot.ts`](../src/lib/snapshot/verdictSnapshot.ts), since 2026-12-03)

A check on our own rules, not part of any verdict (ENGINE_SPEC §10.3 step 5t). `npm run snapshot` runs the full analysis (§1–§9, the same code as the stock page and the screener; AI research only as saved, so no API cost; nothing written to the verdict log) over the Nikkei 225 and saves one row per stock to `data/snapshots/<time>.json` (git-ignored):

- verdict, overall score, quality, confidence, price, fair value with bear and bull, upside, reward ÷ risk;
- what the fair value was built on: method, cash-flow basis, cash conversion and the number of analysts behind the estimate (both since 2026-12-09), growth rate, WACC, EPS and its basis, cyclical basis (§5.1a), ROE, P/B;
- missing data, the ratios where ours and Yahoo's disagree (§2.1), and the error when the stock failed (fetched twice, 2 s apart, before it counts as failed).

It then compares with the latest **full** snapshot (or `SNAPSHOT_BASE=<file>`, any file by name) and writes `data/snapshots/comparison.md`: verdict counts before and after, then every stock whose **verdict changed**, whose **fair value moved more than 10%** *(`FAIR_VALUE_TOLERANCE`, relative to the larger value)* or appeared / disappeared, that **started or stopped failing**, or that was added or removed. Each listed stock shows the inputs that moved (numbers by more than 1%, scores by more than 2%). Price moves alone are not listed. Verdict changes come first, then the largest fair-value moves. `SNAPSHOT_TICKERS=1808.T,1928.T` runs only those stocks (file name ends in `-partial`; compared only on them). Since 2026-12-10 a partial run writes its report to `comparison-partial.md` and is never used as the base of a later run, so a quick one-stock check doesn't overwrite the full scan's report or make the next full scan compare against one stock.

**Database line** (since 2026-12-25, `formatSources`): the snapshot records whether the run reached the database and for how many stocks a saved annual report (the five-year record, §2.3.2) fed the verdict (`sources` in the JSON). The first line of `comparison.md` and `split-comparison.md` says so: "Database: connected; a saved annual report fed the verdict for N stocks", or in bold "Database: not connected", since without it the saved filings, the SEC cache and saved research are skipped and the verdicts differ from the stock page's. When the base snapshot was taken with the other state, a second bold line warns that many changes come from that. Added after the runs of 2026-12-25 went without the database unnoticed (§6.8 point 9): the runner's console warning is hidden by vitest.

**JGB yield line** (since 2026-12-31, `formatSources`): `sources.jgbTenYear` records the 10-year JGB yield the run's Japanese DCFs used and its day (§1.1). The report says "JGB 10-year yield: 2.765% (2026-12-25)", or in bold "not read" with the fixed rate. When the base snapshot used another yield, a bold line warns that Japanese fair values move with it: every Japanese cost of equity starts from it (§5), and a run of 2026-12-31 that couldn't read the file turned Toyota BUY → WAIT on that alone. Snapshots from before 2026-12-31 have no yield, and no warning is given against them.

Since 2026-12-04 the report ends with **official figures vs Yahoo** for the hand-checked companies (§2.2), skipped on partial runs.

**Missing-field check** (since 2026-12-09, ENGINE_SPEC step 5aa; `fieldPresence`, `coverageAlerts`). Each row records whether Yahoo sent ten key raw inputs: revenue, net income, operating cash flow, capex, equity, total debt (since 2026-12-26: the balance-sheet snapshot or any annual row), shares (each present in any annual statement row), trailing EPS, the analysts' estimate (counted only when at least 3 analysts back it, the model's own rule, since 2026-12-09), and price history. The report shows the share of stocks that have each field (failed fetches left out) next to the previous run's, and puts a **"Missing data across the scan"** warning at the top when a field's share fell **15 points or more** since the previous run, or fewer than **50%** of stocks have it *(`COVERAGE_LIMITS`)*. Snapshots from before this check have no field data, so the comparison starts with the next run. Why: on 2026-12-08 Yahoo stopped sending `totalRevenue` overnight; revenue went missing for every stock and 42 fair values or verdicts moved with no rule change (§2, revenue row). First run: every field at 100% except capex (93%) and the analysts' estimate (224 of 225). **The same check on the live screener** since 2026-12-25 (§1.2).

**Split model comparison** (since 2026-12-10, `SNAPSHOT_SPLIT=1`): each stock is also judged with `split.enabled` on the same inputs; `split-comparison.md` (`split-comparison-partial.md` with `SNAPSHOT_TICKERS`) shows verdict counts under both models, how many stocks each gate holds down, the Expectations spread, and every stock whose verdict changes with its Quality / Value / Expectations and gates (§6.8). The snapshot file and `comparison.md` stay on today's model.

**Use:** run it before and after every rule change, and report the comparison with the change. Comparing snapshots taken on different days also shows Yahoo's data changing under us.

---

## 11. Portfolio and the daily check ([`portfolio/dailyCheck.ts`](../src/lib/portfolio/dailyCheck.ts), since 2026-12-09, ENGINE_SPEC 5b)

Built: the tables, the check, the `/portfolio` page with its API (step 2), and the automatic check (step 3). Nothing here changes any verdict.

**Where it runs:** the portfolio API (`/api/portfolio`, `/sales`, `/rules`, `/alerts`, `/check`; opening the page calls `GET /api/portfolio`, which runs the automatic check first when it is due) answers only outside production, like the debug routes, because sign-in isn't on the live site yet. Positions live in the local database (§8); each request sees only the signed-in member's portfolio, or the local workspace when nobody is signed in (§14).

**Positions** ([`db/portfolioStore.ts`](../src/lib/db/portfolioStore.ts)). A position records ticker (normalised: `7203` → `7203.T`), account (`nisa` or `taxable`), buy price, shares bought, date, the highest price since buying (starts at the buy price) and the verdict at the last check (or when bought). Sales are recorded separately. Shares held = shares bought − shares sold. A sale of more than the shares held, or dated before the purchase, is refused, and the position closes when none are left. **Dates** (since 2026-12-26, [`portfolio/requests.ts`](../src/lib/portfolio/requests.ts)): a buy or sale date must be a real calendar day (`2026-02-31` is refused, `isCalendarDate`) and no later than tomorrow in UTC (`latestTradeDate`), so today passes in every time zone (Tokyo is up to 9 hours ahead of UTC) while a date that hasn't come anywhere yet is refused.

**The user's rules** (one set for now; defaults until the user saves their own):

| Rule | Default | Source |
|---|---|---|
| Stop-loss under the buy price | 20%, weekly closes (15% daily until 2026-12-10) | `verdict.stopLossPct`, `verdict.stopBasis` *(param)*, the same stop as the 2 : 1 gate (§6.4) |
| Take-profit 1 | at fair value: 25% of the shares bought | `verdict.exitPlan` *(param)*, as on the card (§6.5a) |
| Take-profit 2 | at fair value × 1.10: half of the rest (37.5% of the shares bought) | same |
| Trailing stop | 10% under the highest price since buying, on the shares still held | `DEFAULT_USER_RULES` |

**The check** (`checkPosition`), per open position, given today's price and the stock's latest logged verdict (§8; its fair value and BUY/WAIT/AVOID):

1. The highest price since buying becomes max(previous highest, today's price).
2. **Stop-loss:** a **week's close** at or under buy price × (1 − 20%) (`verdict.stopBasis` = weekly). Every check reads the closes of the weeks finished since the buy date from the price history (since 2026-12-26; `finishedWeekCloses` in `markets/marketClose.ts`: the last daily bar of each Monday–Friday week whose Friday close has passed, from the past year of daily closes the risk measures also use, §11.1; a Friday holiday leaves Thursday's close as the week's). The first finished week at or under the stop fires the alert, with that close and its date ("the week to 2026-12-11 closed at …"). From a Friday close until the next Monday's open (65.5 hours, `isWeekClose`) today's price counts too, as the week's close. Before 2026-12-26 only that window counted, so a week went unchecked when nobody opened the page then; without price history (Yahoo failing) that is still the only check. Take-profit and trailing-stop checks stay daily.
3. **Take-profit 1:** price ≥ fair value. **Take-profit 2:** price ≥ fair value × 1.10. Both can fire on the same day. Skipped when the latest verdict has no fair value. Share counts are whole shares (rounded down), never more than the shares held.
4. **Trailing stop:** price ≤ highest price × (1 − 10%), only once take-profit 2 has been reached: it guards the last part, as in the exit plan (ENGINE_SPEC §10.4.2). Before that, the stop-loss is the protection.
5. **Verdict change:** the latest verdict differs from the one at the previous check. Reported every time it changes; nothing is reported when there was no earlier verdict.

The stop-loss, both take-profit steps and the trailing stop fire **at most once per position** (a database rule as well: a unique index). Verdict changes can repeat, but each logged verdict alerts at most once per position (unique index `verdict_change_once`, since 2026-12-26). The fair value used is the latest logged one, so the take-profit levels move with it day to day, while the stop-loss is measured from the user's own buy price, not today's price as on the card. A position with no price today is skipped and left unchanged.

**Prices** ([`services/quoteService.ts`](../src/lib/services/quoteService.ts) `fetchPrices`): Yahoo's quote endpoint, latest price per ticker (unofficial; delayed during market hours). A ticker with no price is left out: the page shows "—" and the check skips it. Currency comes with the quote (Tokyo tickers fall back to yen).

**The page** ([`portfolio/portfolioView.ts`](../src/lib/portfolio/portfolioView.ts) `buildPortfolioView`) shows, per open position: shares held (and bought, after a sale), buy price, live price, gain or loss = (price − buy price) ÷ buy price and in money on the shares held, the stop-loss, both take-profit levels ("no fair value" when the latest verdict has none), the trailing stop ("after take-profit 2" until it is armed), and the latest verdict. Also the last 50 alerts (newest first), a form to add a position (account NISA or taxable; the verdict at that moment is stored as the starting point for verdict-change alerts), a sale form per position, and the rules in percent. Saved rules must be between 0 and 100% (the step above fair value may be 0).

**When the check runs** ([`portfolio/marketClose.ts`](../src/lib/portfolio/marketClose.ts) `checkDue`, [`runDailyCheck.ts`](../src/lib/portfolio/runDailyCheck.ts) `autoCheckIfDue`; since 2026-12-10, owner option A):

- **Automatically when the portfolio page is opened**, if a market the open positions trade on has closed since the last check, or there has never been one. Closes: Tokyo 15:30 JST (06:30 UTC), New York 16:00 local time (daylight saving followed), Monday–Friday. Tickers ending in `.T` are Tokyo, all others New York. Exchange holidays are not known: a holiday only causes one extra check on unchanged prices.
- **When the user presses Check now**, at any time.
- Either way the run is recorded in `daily_checks` (time, automatic or manual, positions checked, alerts, tickers with no price), and a manual check counts as the check for that close.
- **Two page loads at once** (since 2026-12-26, `claimCheck`): the automatic run is claimed first, in one transaction under a lock per owner (an advisory lock on the member, or on the local workspace): the last run is read and, when a check is due, a claim row is written. A second load that arrives meanwhile waits for the lock, then sees the claim and doesn't check again. The run fills in its claim when it ends; a run that fails removes it, so the next visit tries again. No positions: no check. No price for any position (e.g. Yahoo down): the automatic check is skipped and not recorded, so the next page visit tries again.
- The page shows when the last check ran and whether it was automatic. Nothing runs while the page is closed, and nothing notifies the user outside the page (options B, scheduled run, and C, notifications, are not built; ENGINE_SPEC 5b).

**Alerts** are stored with the level crossed, the price, the shares the rule covers, the verdict that was used, and the time; each can be marked read. They describe a level and the user's own rule ("your 20% stop-loss was hit", "fair value reached: your first take-profit step"), never an instruction to sell (FIEA). The texts (en/ja/pt `alert*` keys) say which level was reached and how many shares the user's rule covers, e.g. 「{ticker}：2026-12-11 までの週の終値 {price} が、あなたの損切りライン {level} 以下になりました。ルールの対象は {shares} 株です。」 (「週末の終値」 when today's price is the week's close) The page ends with a note that alerts are levels and the user's own rules, not instructions to buy or sell.

**When a request is refused** (since 2026-12-26, [`portfolio/errors.ts`](../src/lib/portfolio/errors.ts)): the API sends only a code, plus the numbers its message needs, and the page shows the message for it in the user's language (`PORTFOLIO_ERROR_KEYS`): `invalid` (400, a value missing or out of range, or a date as above), `not_open` (400, a closed position or not the user's), `too_many_shares` (400, with `max`, the shares held), `sold_before_bought` (400), `cross_site` (403) and `not_json` (415) (§1.4), `unavailable` (503, no database), `not_found` (404, the live site), `server` (500). A reply the page can't read counts as `server`; no reply at all is a network error ([`utils/apiError.ts`](../src/utils/apiError.ts)). Changes (POST, PUT, PATCH) must be this site's own JSON (§1.4). The track record's API answers the same way.

### 11.1 Portfolio value and risk ([`portfolio/risk.ts`](../src/lib/portfolio/risk.ts), since 2026-12-10, ENGINE_SPEC 5c step 1)

Shown on the portfolio page ("Portfolio value and risk"); no verdict uses it.

- **Currency:** everything in yen (owner decision §9.6). US positions are converted at Yahoo's live USD/JPY (`JPY=X`). A position with no price, or in a currency other than yen or dollars, is left out of the totals and listed as "not counted".
- **Total** = value of the open positions (live price × shares held) + **cash** the user enters (yen, 0 or more; owner choice 2026-12-10: positions plus cash, so the total follows prices).
- **Weight** of a stock or sector = its value ÷ total. The **sector** is Yahoo's sector as saved in the verdict log's `stocks` table when the stock was last analysed; a stock never analysed counts as "Unknown", which is shown but never flagged.
- **Loss to the stop** per position = (price − stop) × shares held, in yen; 0 when the price is already at or under the stop. The stop is the one that applies now: the higher of the stop-loss (20% under the buy price) and the trailing stop once armed (§11). **Loss if every stop is hit** = the sum, also as a share of the total.
- **Limits** (the user's rules, editable; defaults from ENGINE_SPEC §2.5):

| Limit | Default | Flagged when |
|---|---|---|
| Risk per position | 1% of the total | loss to the stop > 1% of the total |
| Per stock | 20% | stock weight > 20% |
| Per sector ("theme cap") | 30% | sector weight > 30% |

  A flag is a line in the card stating the level against the user's own limit ("7203.T is 30.0% of your portfolio, above your 20.0% limit per stock"), never an instruction to sell (FIEA).
- **Price swings over the past year** (since 2026-12-25, ENGINE_SPEC 5c later items; `priceSwings`): per open position, from the last 253 daily closes (`SWING_DAYS` 252 returns; Yahoo price history, fetched when the page loads or the check runs). **Volatility** = sample standard deviation of daily log returns × √252. **Worst drop** = the largest fall from a high to a later low within that year (e.g. −32%). Both are blank with fewer than 60 returns (`SWING_MIN_RETURNS`) or when Yahoo sends no history. Display only, with the note that they describe the past; no limit, flag or verdict uses them. Checked 2026-12-25 on live data: Toyota 35% / −32%, Apple 25% / −13%.
- **Holdings that moved together** (since 2026-12-25; `returnCorrelation`, `correlatedPairs`): for every pair of different holdings, the Pearson correlation of daily log returns over the past year, on the dates both traded (a holiday on one side is skipped, not misaligned), between consecutive shared dates; blank with fewer than 60 shared returns. Pairs at **0.7 or more** *(`CORRELATION_SHOW_MIN`)* are listed, highest first, at most **5** *(`CORRELATION_MAX_PAIRS`)*, with the note that holdings moving together carry risk closer to one larger position. Tokyo and New York closes on the same date are hours apart, so a pair across the two markets reads lower than it is (said on the card). Display only: no limit, flag or verdict. Checked 2026-12-25 on live data: MUFG–SMFG 0.93, MUFG–Nintendo 0.12, Toyota–MUFG 0.43, Toyota–Apple 0.09.
- **Your positions against the market** (since 2026-12-25, the last 5c item; [`portfolio/vsIndex.ts`](../src/lib/portfolio/vsIndex.ts) `vsIndex`; method chosen by Claude as the simple default, open for the owner to change): each **open** position's price change since its buy price (live price ÷ buy price − 1) against its market's index over the same days: **TOPIX** (1306.T) for Tokyo stocks, the **S&P 500** for the rest, each in its own currency. The index starts at its close on the buy date, or the last close before it (weekend, holiday); it ends at its latest close. **Price only on both sides**: dividends are left out of the stock and of the index ETF alike. Difference in percentage points. Per market, a total **weighted by cost** (buy price × shares held). Left out: positions with no live price, bought before the index history starts (about 5 years), or with no index data. Sold shares and cash are not counted, so this is not a time-weighted portfolio return. Index closes come from `fetchIndexPrices` (the same cached series the beta uses). Display only, a card on the portfolio page.

**Position size** (`sizeForRisk`; shown on the verdict card since 2026-12-10, §11.2): shares = the smaller of (total × risk per position) ÷ (price × stop %) and (total × per-stock limit) ÷ price, in yen, rounded down to the lot (100 shares for Tokyo, 1 elsewhere). Example: total ¥10M, 1%, 22.5% sizing stop (below), price ¥3,000 → ¥100,000 ÷ ¥675 = 148 → **100 shares** (cost ¥300,000, loss at the sizing stop ¥67,500).

### 11.2 "Your size" on the verdict card ([`portfolio/positionSize.ts`](../src/lib/portfolio/positionSize.ts) `positionSizeFor`, since 2026-12-10, ENGINE_SPEC 5c step 2)

- **When:** only on a **BUY** card, under the exit plan, and only where the portfolio API answers (locally; production returns 404, so the line is not shown there). It does not change the verdict.
- **Inputs:** today's price on the card, the stock's currency, the portfolio total of §11.1 (open positions at live prices + cash), the live USD/JPY for US stocks, and the user's rules: **their** stop-loss % (default 20%, the same as the card's exit plan unless they changed it), risk per position (1%) and per-stock limit (20%). With the weekly stop basis the size is worked out on the stop **plus 2.5 points** *(param `verdict.weeklyStopSizingBuffer`)*, because a fall during the week can go past the level before Friday's close is checked: 22.5% by default. The card says so ("sized for a fall of 22.5%").
- **Shares** = `sizeForRisk` (§11.1): the smaller of the risk limit and the per-stock limit, rounded down to the lot (**100 shares for Tokyo tickers, 1 elsewhere**). Example: ¥20M total, Credit Saison at ¥4,811: ¥200,000 ÷ (¥4,811 × 22.5%) = 184 → **100 shares**, about ¥481,100; loss at the sizing stop ¥108,248 = 0.54% of the portfolio. With ¥10M the risk limit allows 92 shares, under one lot, so the card says the lot is too big for the rule.
- **Shown:** shares, cost in the stock's currency, the loss at the user's stop in yen and as a share of the portfolio, and the user's limit; "capped by your limit per stock, for this buy on its own" when that limit set the number; "you already hold N shares. The size above leaves them out: with them you may be over your limit per stock" when open positions hold the stock (the size is **not** reduced by them, and the sector limit isn't applied: it is the size of one position under the rules; wording since 2026-12-26, so the limit doesn't read as room left); "less than one lot fits your risk per position" when 0 shares come out; "enter your positions or cash" when the total is 0. Nothing is shown when a US stock's dollar rate is missing or the currency is neither yen nor dollars.
- Wording is the user's own limits, never "buy N shares" (FIEA).
- **Falling price** (since 2026-12-10, 5c step 3): when the card shows the falling-price warning (§6.4), the size is also split into **up to 3 steps of whole lots**, as even as possible, larger first (`splitIntoSteps`: 300 → 100 / 100 / 100; 500 → 200 / 200 / 100; 200 → 100 / 100; 22 single shares → 8 / 7 / 7). The card lists: step 1 now; the next step when the price closes back above the lower of its 50- and 200-day averages; the last when it closes above the higher one; each only while the verdict is still BUY. Without a size (no portfolio, or production), the steps read "about a third". A size of one lot can't be split: the card says so as a fact about the user's size ("your size is one lot, so a plan in steps doesn't apply: one lot is the smallest amount that can be traded"; since 2026-12-26, before it said to buy at once or wait). It is "a plan in steps, if you choose", never an instruction (FIEA).

---

### 11.3 Simulator ([`portfolio/simulator.ts`](../src/lib/portfolio/simulator.ts) `simulate`, since 2026-12-10, ENGINE_SPEC 5q)

Arithmetic on the user's own numbers, never a forecast or a recommendation (FIEA). Page `/simulator` (linked from the home page; the verdict card links to it with the ticker, the live price as the buy price, take-profit 1 = fair value as the sell price and "your size" as the shares, all editable). No server data, so it works in production too.

Inputs: shares, buy and sell price (stock currency), dividends per share received over the whole holding, fee per trade in yen (0 by default: most Japanese online brokers charge none), account (NISA by default, or taxable), Japanese or US stock; for US stocks the yen-per-dollar rate at the buy and at the sell. Quick buttons ("Sell at") set the sell price to −20%, −10%, +10%, +25% or +50% from the buy price (−20% = the default stop, §6.4); the one matching the typed sell price is shown as chosen.

1. Cost = shares × buy price × buy rate; proceeds = shares × sell price × sell rate (rate = 1 for yen).
2. **Gain** = proceeds − cost − 2 × fee (includes the exchange-rate effect for US stocks).
3. **Dividends** = shares × dividends per share × sell rate. US stocks: **10%** US tax withheld *(`SIM_TAX.usWithholding`)*, also inside NISA.
4. **Japanese tax** = **20.315%** *(`SIM_TAX.taxable`: 15.315% national incl. reconstruction tax + 5% local)* × (gain if positive + dividends after US tax) in a taxable account; **0** in NISA. A loss pays no tax; offsetting it against other gains, and the foreign tax credit, are not modelled (stated on the page).
5. **Result after tax** = gain + dividends − US tax − Japanese tax; as a % of cost + the buy fee.
6. **Break-even sell price** = (cost + 2 × fee) ÷ (shares × sell rate), dividends left out (tax doesn't move it: no gain, no tax).

**What the page shows** (since 2026-12-14, #27; display only, `simulate` unchanged, [`features/simulator/utils.ts`](../src/features/simulator/utils.ts)):
- Nothing is worked out until the shares and both prices are typed in: an empty state with "Fill in an example" (100 shares, ¥2,000 → ¥2,500, ¥60 dividends, no fee, taxable account; tagged "Example numbers"). Numbers `simulate` can't use (shares, prices or rates not above 0, negative dividends or fees) give a "Check the numbers" message instead of a result.
- **You keep** = the result after tax (step 5), with the % on cost + buy fee and the account.
- **Breakdown** (`breakdown`): price gain = proceeds − cost (step 2's gain before the two fees), dividends, fees, US tax on dividends, Japanese tax, you keep; price gain + dividends − fees − US tax − tax = you keep. Then the break-even sell price.
- **Bar** (`barParts`): price gain (or loss), dividends, fees, US tax and tax, each as its share of the sum of those amounts; amounts of 0 are left out.
- **Comparison note**: the same numbers run through `simulate` in the other account (NISA ↔ taxable): "In a NISA account you'd keep X — Y more…", or with NISA chosen "In a taxable account you'd keep X — Y less…"; the same result (no gain, no dividends) says so.
- Tax rates in the text come from `SIM_TAX`.

## 12. TOPIX track record ([`track/evaluate.ts`](../src/lib/track/evaluate.ts), since 2026-12-10)

The forward test of the model against TOPIX, by the rules fixed on 2026-11-30 before any data (ENGINE_SPEC §10.5; owner chose the forward test over a rough past-data test on 2026-12-10). Nothing here changes any verdict.

**Cohorts** (`npm run cohort`, [`scripts/trackCohort.run.ts`](../src/scripts/trackCohort.run.ts); tables `track_cohorts`, `track_members`, DATABASE §1a):
- On the **first trading day of each month**, the run analyses the Nikkei 225 exactly like the screener (saved AI research only, no API cost), logs every verdict to the verdict log (`source = screener`), and saves that month's BUYs as one cohort with the engine version, the universe (the tickers covered), and each BUY's verdict id and price.
- **One counted cohort per month: the first run counts.** A second run in the same month is refused (database rule as well).
- **On schedule** = the run's Tokyo date is on or before the month's first trading day (taken from the benchmark's price history; Jan 1–3 and other holidays are therefore handled). A later run is reported but not counted.
- **Pilot cohorts** (`COHORT_PILOT=1`) can be run any day; they are reported but never counted. The first one was run on 2026-12-10 (4 BUYs: ANA, Toyota, Astellas, CyberAgent; engine version 13), so the machinery can be seen working before January.
- A run with no BUY is saved as an empty cohort and counted as a month with no BUY.
- The run's last line names the JGB 10-year yield it used and its day (since 2026-12-31): on the first trading day the Ministry's new monthly file can still be empty, and the last saved day is used then (§1.1).

**Judging a cohort** (`evaluateCohort`), from daily dividend- and split-adjusted closes (Yahoo chart, unofficial; [`services/adjustedPrices.ts`](../src/lib/services/adjustedPrices.ts); a session that hasn't closed yet is left out):
- **Entry:** each stock's close on the **next trading day after the run** (Tokyo date; trading days from the benchmark).
- **Exit:** the first close on or after entry + 6 months and entry + 12 months (same calendar day, clipped to the month's end).
- **Stop:** the first **week's last close** at or under entry × (1 − 20%) sells the stock at that close; its money stays in cash (0%) until the period ends (dated rule change 2026-12-10, ENGINE_SPEC §10.5; before: 15% on any daily close). A **no-stop** version is always shown too.
- **Costs:** 0.1% on the buy and 0.1% on the sell: return = exit ÷ entry × (1 − 0.001) ÷ (1 + 0.001) − 1. No tax (NISA).
- **Delisted or taken over:** if a stock's prices end before the benchmark's, it is counted at its last traded close, never dropped (a tender-offer price is not known to the app).
- **Basket:** equal weight, the average of the stocks' returns. **Benchmark:** 1306.T (NEXT FUNDS TOPIX ETF) adjusted close, entry to exit, no costs. **vs TOPIX** = basket − benchmark.
- **Drawdown:** the equal-weight basket's worst fall from its high, day by day, stops included, before costs.
- Before the period ends the figures are shown as **in progress** (to the latest close); before the entry close exists, **not started**.

**Summary** (`summarize`, over counted cohorts only; also per engine version when there is more than one): finished cohorts per hold, average vs TOPIX with and without stops, share of cohorts beating TOPIX, worst basket drawdown, number of BUYs and months with no BUY.
- **Judgement:** "preliminary" until **12 cohorts** have finished their 12-month hold **and** there are at least **30 BUYs**; then "works" only if the average vs TOPIX is above 0 at **both** 6 and 12 months, stops included, else "does not work". Per-stock results are context only.

**On screen** (since 2026-12-10): the **Track record vs TOPIX** page (`/track-record`, linked from the home page; local only like the portfolio, since there is no sign-in) shows the same figures, judged on the server each time it opens with live prices (`buildTrackRecord`, [`track/trackRecord.ts`](../src/lib/track/trackRecord.ts)): the summary with the judgement, a summary per engine version when counted cohorts span several, then each cohort newest first (counted / pilot / late, run time, entry date, the 6- and 12-month rows, each stock's return and any stop or delisting). Layout (#28, 2026-12-14): title on the left, the time the prices are from and **Refresh prices** on the right; a yellow **Too early to judge** note while the judgement is preliminary (fewer than `minCompleteCohorts` finished cohorts or `minBuys` BUYs); four tiles: finished cohorts (longest hold, x / 12, with a bar), BUYs (x / 30, with a bar), average vs TOPIX after the longest hold and the worst drawdown of any cohort and hold (`trackTiles` in `features/track-record/utils.ts`; a dash until a hold has finished); the per-hold summary table only once a hold has finished; per-version cards only when counted cohorts span more than one engine version; cohort cards with month, BUY count, badge, entry close and engine version, a table per hold (No stop, TOPIX and Drawdown hidden below 640 px) and the stocks as chips. A panel beside it (sticky from 1,024 px, below on phones) lists the fixed rules, read from `TRACK_RULES` (never typed in the strings), and the dates they were fixed and the stop changed (`TRACK_RULES_HISTORY` in [`track/rulesHistory.ts`](../src/lib/track/rulesHistory.ts): 2026-11-30, 2026-12-10), then why the page exists. No command-line text on the page. Display only; the rules in `evaluate.ts` did not change. **Report file:** `npm run track-record` writes the same to `data/track/track-record.md` (git-ignored), using the same code.

**Basket view in the screener** (since 2026-12-10, `features/screener/components/BasketCard.tsx`): above the scan results, the scan's BUYs (failed rows left out), highest score first, each at an equal weight of 100% ÷ number of BUYs, with each ticker linking to its stock page. While the scan runs it says "so far". With no BUY it says this would be a month with no BUY. It is the basket the track record holds when the scan is the month's first-trading-day run; display only, not a recommendation.

**Timing note:** verdicts moved with intraday prices (fixed 2026-12-10: verdicts are now judged on the last finished close, §1.1). On 2026-12-10 the full snapshot at 09:48 JST found 2 BUYs, while the pilot run at 10:07 found 4 (ANA and Toyota crossed their Buy Below in between). The rules only say "on the first trading day"; running after the 15:30 close makes the signal use that day's close.

---

## 13. Price-only backtest ([`backtest/priceSignals.ts`](../src/lib/backtest/priceSignals.ts), since 2026-12-10, ENGINE_SPEC §10.3 step 6)

A test of **price-only signals** on past data, judged by **the same fixed rules as the track record** (§12, ENGINE_SPEC §10.5): `evaluateCohort` and `summarize` are reused unchanged. It can't test the verdict itself: Yahoo has no statements as they were at each past date (that needs point-in-time data, step 9). **Changes no verdict**; it gives evidence for owner decisions.

1. **Data** (`npm run backtest`): 6 years of dividend- and split-adjusted daily closes (Yahoo) for **today's** Nikkei 225 and 1306.T. About 40 seconds.
2. **Cohorts**: on the first trading day of each month (1306.T's calendar), after the Tokyo close, a signal picks stocks from the closes known that day (no look-ahead). A stock needs 200 closes first. The first 11 months of data only warm up the averages.
3. **Signals** (`PRICE_SIGNALS`):
   - every stock (the universe, equal weight): the baseline;
   - not falling / falling: falling = last close under both the 50- and 200-day simple averages (the verdict card's rule, §6.4);
   - top / bottom 20% by 12-1 month momentum: return from 252 to 21 trading days ago.
4. **Judged** per signal: entry at the next day's close, the track record's stop (−20% on weekly closes since 2026-12-10; the first run below used −15% daily) (no-stop view too), 0.1% per side, equal weight, 6 and 12 months vs 1306.T. The report shows cohorts that finished 12 months, stocks per cohort, average excess return at 6 and 12 months (with and without the stop), share of cohorts that beat TOPIX, and the worst 12-month drawdown → `data/backtest/price-signals.md`.
5. **Survivorship bias**: the universe is today's index, so companies that left it are missing. Every row looks better than it was, and stocks that fell and recovered are over-represented, which makes the stop look **worse** than it would have been. Compare the rows with each other, not with zero.

**First run (2026-12-10; 50 cohorts from 2021-11 finished 12 months)**, 12 months vs TOPIX, stop included (no stop in brackets):

| Signal | Stocks per cohort | 12 months | Beat TOPIX | Worst drawdown |
|---|---|---|---|---|
| Every stock | 223 | −4.4% (+3.1%) | 20% | −21.7% |
| Not falling | 167 | −4.4% (+3.2%) | 20% | −22.4% |
| Falling | 56 | −5.9% (+1.3%) | 28% | −21.3% |
| Top 20% momentum | 43 | −5.9% (+5.8%) | 29% | −34.3% |
| Bottom 20% momentum | 43 | −5.8% (+1.4%) | 17% | −17.5% |

**Rerun with the new track-record stop (−20% on weekly closes, 2026-12-10)**, 12 months vs TOPIX: every stock +0.8%, not falling +0.7%, falling −1.1%, top momentum +1.5% (worst drawdown −35.7%), bottom momentum −1.4%. Falling stocks still lag the rest by about 1.8 points a year.

What it says, with the bias in mind:
- **Falling stocks lagged by about 1.5–2 points a year.** That supports the falling-knife warning and buying in steps (5c), but it is too small for a hard gate (§10.5 decision 3 stands).
- **Momentum**: top beat bottom by about 4 points a year without the stop, but with the deepest drawdown.
- **The −15% stop on daily closes cost about 7 points over 12 months** in every row: stocks often fell 15% and recovered. This is the largest effect in the table, partly inflated by the survivorship bias, and it is a question for the exit plan (ENGINE_SPEC §10.4; the stop also sets the downside in the 2 : 1 gate). The track record's rules stay as fixed (stop included, no-stop view reported).

### 13.1 Stop rules compared (`compareStops`, since 2026-12-10)

The same cohorts (signal "every stock") judged with different stops (`STOP_VARIANTS`); only the stop changes. `evaluateCohort` takes an optional `StopRule` (`pct`, `basis` daily or weekly, `trailing`); the track record always uses its fixed rule (`TRACK_STOP`: 20% under the entry close, weekly closes, since 2026-12-10; 15% on daily closes before). Weekly = checked only on the last trading day of each week. Trailing = level under the highest close since entry. "Positions stopped" = share of stock positions closed by the stop within 12 months.

**First run (2026-12-10, 50 cohorts)**, vs TOPIX:

| Stop | 6 months | 12 months | Positions stopped | Worst drawdown (12 m) |
|---|---|---|---|---|
| −15%, daily closes (track-record rule and app default until 2026-12-10) | −1.4% | −4.4% | 37% | −21.7% |
| −20%, daily closes | −0.3% | −1.7% | 24% | −22.4% |
| −25%, daily closes | +0.5% | +0.3% | 15% | −23.0% |
| −15%, weekly closes | +0.2% | −1.0% | 28% | −21.9% |
| −20%, weekly closes (track-record rule and app default since 2026-12-10) | +0.8% | +0.8% | 18% | −22.5% |
| −20% trailing, daily closes | −2.0% | −8.5% | 61% | −19.5% |
| No stop | +1.4% | +3.1% | 0% | — |

What it says, with survivorship bias in mind (every stop looks worse than it was): the −15% daily stop sold more than a third of positions within a year, and most of them recovered. Checking on weekly closes or widening to −20% gives back 3–6 points a year while the basket's worst drawdown barely changes (−21.7% → −22.5%), because the stop mostly sold stocks that came back, not the ones that sank further. A tight trailing stop is the worst rule here. **Owner decision 2026-12-10:** −20% on weekly closes everywhere (`verdict.stopLossPct` 0.2, `verdict.stopBasis` 'weekly' in `params.ts`): the app's default rule (`DEFAULT_USER_RULES.stopLossPct`), the downside in the 2 : 1 gate, the exit levels, "your size" (sized on the stop plus `weeklyStopSizingBuffer` 2.5 points, §11.2) and the track record's rules (§12, dated in `track/rulesHistory.ts`; changed before the first counted cohort).

## 14. Accounts and sign-in ([`auth/auth.ts`](../src/lib/auth/auth.ts), since 2026-12-25, #32; **local only**)

Better Auth 1.7 on our own Postgres (02 Tech Stack), tables in [DATABASE.md](https://github.com/yanocv/stock-verdict/blob/dev/docs/DATABASE.md). Off on the live site: `ACCOUNTS_ENABLED` ([`localFeatures.ts`](../src/lib/localFeatures.ts)) is the same rule as the portfolio's for now, and `/api/auth/*` answers 404 while it is off or there is no database. It becomes an environment switch once Neon and an email service are set up. No screens yet.

- **Sign-up:** name, email, password of at least **8** characters (`MIN_PASSWORD_LENGTH`); stored as a hash in `auth_accounts`. Language `en` by default (`users.language`).
- **Address check before the first login** (§3-1): sign-up sends a link; logging in before it is opened is refused (403). Opening the link confirms the address and logs the member in. Links work for **1 hour** (`LINK_HOURS`).
- **Session:** **30 days after the last visit** (`SESSION_DAYS`), renewed at most once a day (`SESSION_RENEW_DAYS`), owner decision #10. No "keep me logged in" choice.
- **Password reset:** a link by email; setting the new password **ends every session** of that member (`revokeSessionsOnPasswordReset`) and the log-in lock on the address (below; the link proves the address is theirs).
- **Google:** turned on only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. While sign-up needs an invite code, Google logs in existing members only (`disableSignUp`), so it can't be used to sign up without one.
- **Email:** no email service is chosen yet; locally the link is written to the server log (`logMailer`, "[auth] no email service, open this link: …"). In production the link is never written: only the kind of mail and a masked address ("h***@example.com", `maskAddress`; since 2026-12-26), so nobody who can read the logs can use a reset link. Tests read it from memory (`memoryMailer`).
- **Secret and address** ([`auth/settings.ts`](../src/lib/auth/settings.ts) `authSettings`, since 2026-12-26): `BETTER_AUTH_SECRET` signs the session cookies and the address-check and reset tokens; `BETTER_AUTH_URL` is the app's address. Locally a fixed development secret and `http://localhost:3000` are used when they aren't set. **In production sign-in stays off** (and logs why) unless the secret is set, at least **32** characters (`MIN_SECRET_LENGTH`) and not the development one, and the address starts with `https://`: the development secret is public in this repository, so anyone could forge what it signs, and without an https address the links would point to localhost and the cookies could lose their Secure flag.
- **Rate limits** (since 2026-12-26, `AUTH_RATE_LIMITS` in `auth.ts`; on in production, off locally unless asked for): counted per address **in the database** (`rate_limits`, DATABASE.md), so every server instance sees the same count: sign-in **10 per 15 minutes**, sign-up **5 an hour**, reset link **3 an hour**, address-check link **3 an hour**, setting a new password **5 per 15 minutes**; over the limit 429 with `X-Retry-After`. The address is Vercel's `x-real-ip`, else `x-forwarded-for`. Calls the server makes itself (not through the HTTP handler) aren't counted.
- **No address check through sign-up:** signing up with an address that already has an account answers the same as a new sign-up (no session either way, the address check is required), so sign-up can't be used to find out whether an address has an account.
- **Log-in lock** (since 2026-12-26, §6; [`auth/signInLock.ts`](../src/lib/auth/signInLock.ts) `SIGN_IN_LOCK`, checked by the hooks in [`auth/guards.ts`](../src/lib/auth/guards.ts)): **5 wrong passwords in 15 minutes** for one address lock it for **15 minutes**. Every wrong password counts: at log-in, when changing the password (the current one), at Better Auth's `/verify-password` (its check of a signed-in member's password, which answers over HTTP), and when confirming a change of email or deleting the account (below). The 5th still gets the usual wrong-password answer; from then until the lock ends, every try gets **423** (`ACCOUNT_LOCKED`) with `Retry-After` in seconds and the password isn't checked, so the right one doesn't get in either. Tries during the lock aren't counted, so they don't make it longer. A right password before the 5th, a password reset and deleting the account start the count again. Counted per address in lower case **in the database** (`sign_in_failures`, `sign_in_locks`, DATABASE.md), so every server instance sees the same count; wrong passwords are counted one at a time (one advisory lock), and each count removes rows that no longer matter. An address without an account is counted the same way, so the lock can't tell anyone which addresses have one. On everywhere, locally too (the rate limits above count per client address; this counts per account address).
- **Invite code** (since 2026-12-26, §6 Launch; `signUpRule` in `settings.ts`): until `REGISTRATION_OPEN=true`, sign-up needs one of the codes in `SIGNUP_INVITE_CODES` (comma-separated; codes shorter than **12** characters are ignored, `MIN_INVITE_CODE_LENGTH`, so none can be guessed), sent with the sign-up as `inviteCode` and compared exactly (case and spaces count) in constant time. A code works any number of times; to retire one, take it out of the list. Without a valid one: **403** `INVITE_CODE_INVALID`; nothing is stored and no mail goes out. With no usable code set, nobody can sign up in production; locally anyone can, so a developer needs no setup.
- **Password again before sensitive changes** (since 2026-12-26, §3-1; `guards.ts`): changing the email or deleting the account needs the password in the same request (`password`): missing → **400** `PASSWORD_REQUIRED`, wrong → **400** `INVALID_PASSWORD` (counted by the lock). A member without a password (Google only) confirms by having logged in within the last **10 minutes** (`REAUTH_MINUTES`; the session's start), else **403** `SESSION_NOT_FRESH`; the lock doesn't apply to them, as there is no password to guess. Changing the password asks for the current one (Better Auth's own check; wrong → 400 `INVALID_PASSWORD`, counted).
- **Change email** (since 2026-12-26): after the password, a link goes to the **new** address, and the email changes only when it is opened (it stays confirmed). An address that already has an account gets no mail and the same answer, so this can't be used to test addresses either.
- **Log out on all devices** (§3-1): `/revoke-sessions` ends every session of the member (Better Auth's own; tested since 2026-12-26).
- **Delete account** (since 2026-12-26): `/delete-user` with the password (or the 10-minute log-in) deletes the member, every session and login, and the address's lock rows; the rest goes by cascade (below).
- **Error codes:** the hooks answer `{ code, message }` like Better Auth's own errors (`AUTH_ERRORS` in `guards.ts`); the message is English and for logs only, the screens will show their own words for each code.
- **Whose portfolio:** positions (with their sales and alerts), the exit rules, the cash and the daily-check runs carry the member's `user_id`; rows without one are the **local workspace**, the portfolio as it was before accounts. Every portfolio request reads the session cookie (`portfolioStoreFor`, [`portfolio/storeFor.ts`](../src/lib/portfolio/storeFor.ts)): signed in → only that member's rows; not signed in → the local workspace (local only, so it is the owner's own machine). `createPortfolioStore(db, now, userId)` limits every read and write to that owner: another member's position reads as missing, so it can't be sold, checked or have its alerts marked read (tested in `portfolioStore.test.ts`). Each member has one rules row; without one the defaults apply (§11).
- **Moving the local workspace to an account:** `claimLocalWorkspace(db, userId)` gives every local position (with its sales and alerts) and check run to one member in one transaction; the local rules and cash move only when the member has no rules of their own. Running it again moves nothing. Not called by any screen yet: it is for the owner's first account.
- **Deleting a member** (Delete account above, or by hand) deletes their sessions, logins, positions, sales, alerts, rules and check runs (`ON DELETE CASCADE`).
- **Not built yet** (next steps of #32 and #33): the watchlist in the database (it is still in the browser), verdict history per member; the screens; terms acceptance at sign-up; the CAPTCHA on sign-up and password reset (§6; the provider and its keys are the owner's choice); a note to the old address when the email changes (needs an email service); open owner decisions in ENGINE_SPEC §15.

