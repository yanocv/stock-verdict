# How we work

| Item | Value |
| --- | --- |
| Updated | 2026-12-10 |
| Owner | Hayato Yano (PM) |

How work moves from an idea to the live app, what "done" means, and how quality is checked.

## Roles

| Role | Who | Responsibilities |
| --- | --- | --- |
| Product owner and PM | Hayato Yano | Requirements, priorities, decisions, design, review and every commit |
| Implementation | AI coding agent (Claude Code) | Code, tests and documentation updates, following the rules in `CLAUDE.md` |
| Review and documents | AI assistant (Claude) | Requirement and design documents, reviews, diagrams |

The AI agent cannot commit or push: that is blocked in the repository's agent settings. Every change is reviewed and committed by the owner.

## From idea to live app

```mermaid
flowchart LR
    A[Idea or problem<br/>found] --> B[Decision<br/>recorded]
    B --> C[Documents<br/>updated]
    C --> D[GitHub issue]
    D --> E[Change + tests<br/>+ docs]
    E --> F[Checks: lint,<br/>types, tests]
    F --> G[Owner review<br/>and commit]
    G --> H[Push to dev]
    H --> I[Live app<br/>Vercel]
    H --> J[Docs site<br/>GitHub Pages]
```

- `dev` is the working and default branch. Pushing to it updates the [live app](../demo.md) and this site automatically.
- Open questions and decisions are tracked in [GitHub Issues](https://github.com/yanocv/stock-verdict/issues); decisions are recorded in the [decision log](./decisions.md).

## Definition of done

A change is done only when all of these are true:

- Lint, type check and all tests pass.
- Every rule it adds or changes is written down in the same change: calculations, thresholds, verdict logic, alerts, data sources and database tables.
- If it can change a live verdict, this is stated, and the verdict snapshot is run before and after.
- Every new text appears in English, Japanese and Portuguese.
- Alerts and messages describe the user's own rules, not instructions to trade.

## How quality is checked

| Check | What it catches | When |
| --- | --- | --- |
| Automated tests (684) | Broken formulas and logic | Every change, and in CI on every push |
| Hand-checked figures | Calculation errors: our code must reproduce figures copied by hand from companies' own earnings reports | Every test run |
| Verdict snapshot | Unexpected changes: the whole Nikkei 225 is analysed and compared with the previous run | Before and after every rule change |
| Data warnings | Bad source data: suspicious figures block a BUY | Every verdict |
| Official filings | Unofficial data errors: EDINET and SEC figures replace disagreeing ones | Every verdict |
| Track record vs TOPIX | Whether the engine actually works, judged by rules fixed in advance | Monthly |

## Editing diagrams

The business flow diagrams are `.drawio.svg` files in `docs/public/diagrams/` (Japanese in `docs/public/ja/diagrams/`, Portuguese in `docs/public/pt/diagrams/`). Each file is both the picture on the site and an editable draw.io file: open it in draw.io, or in VS Code with the Draw.io Integration extension, and save. The site updates on the next push.

## Planned

- Checks before every commit (format, lint, secret scan).
- Dependency audit, code scanning and branch rules on GitHub.
- Separate production branch with releases and a changelog.
