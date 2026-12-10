---
aside: false
---

# Business Flow

| Item | Value |
| --- | --- |
| Document | 03 Business Flow |
| Version | 1.1 |
| Updated | 2026-12-10 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md) |

These diagrams show how users and KabuCheck work together, from finding an investment idea to reviewing a past decision. Columns are the people and systems involved; rows are the stages of the flow. Click a diagram to open it full size.

::: tip Editing the diagrams
Each diagram is a `.drawio.svg` file in `docs/public/diagrams/`: an image and an editable draw.io file in one. Open it in draw.io, or in VS Code with the Draw.io Integration extension, then save. The page updates automatically.
:::

## Investment cycle

The cycle a member repeats for every stock: find an idea, check it, decide, hold, and review. The other diagrams detail each part.

<a href="/stock-verdict/diagrams/investment-cycle.drawio.svg" target="_blank"><img src="/diagrams/investment-cycle.drawio.svg" alt="Business flow: investment cycle"></a>

## Stock check

What happens between entering a ticker and seeing a verdict. Guests and members follow the same flow; members' own settings are used where they have changed them.

<a href="/stock-verdict/diagrams/stock-check.drawio.svg" target="_blank"><img src="/diagrams/stock-check.drawio.svg" alt="Business flow: stock check"></a>

- The verdict is judged on the last finished trading day's closing price, so it does not change during the day.
- If a data source fails, the verdict is still shown with less detail and a clear label.
- The AI summary never delays the verdict. If the AI service is unavailable, the verdict is shown without it.

## Sign-up and login

How a guest becomes a member. A guest who tries a member feature (watchlist, alerts, holdings) is returned to it after logging in.

<a href="/stock-verdict/diagrams/signup-login.drawio.svg" target="_blank"><img src="/diagrams/signup-login.drawio.svg" alt="Business flow: sign-up and login"></a>

## Holding and alerts

What KabuCheck checks for a member's holdings and watchlist after each market close, and how the member responds. Alerts describe the member's own rules and risk levels, never instructions to trade.

<a href="/stock-verdict/diagrams/holding-alerts.drawio.svg" target="_blank"><img src="/diagrams/holding-alerts.drawio.svg" alt="Business flow: holding and alerts"></a>

## Custom analysis settings

How a member changes the way KabuCheck judges stocks, and checks the effect before saving. Past verdicts keep the settings they were made with, so a member can tell whether a verdict changed because of the market or because of their own settings.

<a href="/stock-verdict/diagrams/custom-settings.drawio.svg" target="_blank"><img src="/diagrams/custom-settings.drawio.svg" alt="Business flow: custom analysis settings"></a>
