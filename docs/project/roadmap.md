# Roadmap

| Item | Value |
| --- | --- |
| Updated | 2026-12-10 |
| Owner | Hayato Yano (PM) |
| Tracking | [GitHub Issues](https://github.com/yanocv/stock-verdict/issues) |

KabuCheck is released in four phases (see [Requirements, section 7](../01-requirements.md#_7-release-phases)). Phase 1 is built and [live](../demo.md); the project is now in a **docs-first stage**, writing the full design document set before building phase 2.

## Phases

| Phase | Scope | Status |
| --- | --- | --- |
| 1. Core analysis | Stock check, market overview, Nikkei 225 screener, AI summary, three languages | **Live** |
| 2. Accounts and personal features | Login, My Page, watchlist, portfolio, alerts, rules, history, custom settings | Planned. Portfolio, rules and daily checks already work locally |
| 3. Advanced analysis | Email alerts, "priced in" detection, early warnings, holding advice, 10-year durability, TOPIX tracking | Planned. TOPIX track record and price backtest already built |
| 4. Mobile app | iOS and Android apps with push notifications | Later |

## Milestones reached

| Date | Milestone |
| --- | --- |
| 2026-10-20 | Foundation complete: scoring engine, DCF fair value, Japan filter, macro and news scores, AI summary, 266 automated tests and CI |
| 2026-10-25 | Engine review: model redesigned around investing principles; plan approved ([decisions](./decisions.md)) |
| 2026-11-19 | Bear, base and bull fair values; 2:1 reward-to-risk rule; verdict log as a decision journal; **docs-first stage starts** |
| 2026-11-23 | Verdicts decided by gates instead of an average; AI company research with a budget guard |
| 2026-12-03 | Screener covers the full Nikkei 225; ratios calculated from raw figures; error-proofing (verdict snapshot, data warnings) |
| 2026-12-09 | Portfolio, personal rules and daily checks after market close (local) |
| 2026-12-10 | Official filings correct unofficial data (EDINET for Japan, SEC EDGAR for the US); price-only backtest; requirements, business flow and docs site published; **live demo on Vercel** |

## Next

In order:

1. **Finish the design document set:** screen transitions, tech stack, design, specification rules, calculation rules, data model, API, error handling.
2. **Demo hardening:** saved demo data so the live app never depends on a slow data source; hide local-only screens on the live site.
3. **CI/CD and security:** checks on every commit, secret scanning, dependency audit, branch rules ([How we work](./how-we-work.md)).
4. **Phase 2:** accounts with a proven auth service, a hosted database, then My Page, alerts and custom settings.
5. **Judge the engine against TOPIX:** the track record needs 12 finished monthly cohorts before it counts ([decisions](./decisions.md#success-is-measured-against-topix-with-rules-fixed-in-advance)).
