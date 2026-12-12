# KabuCheck documentation

> **Docs-first phase** (owner decision, 2026-11-19): coding is paused. Every document below is written and approved first; the code is then revisited and built against them.
> Exception (owner, 2026-11-23): targeted verdict fixes resumed because BUY verdicts were practically impossible; each is documented in `CALCULATIONS.md` and `ENGINE_SPEC.md` as usual.
> Website: the numbered documents are published at https://yanocv.github.io/stock-verdict/ (VitePress; `npm run docs:dev` to preview; config in `.vitepress/`). Working notes (`CALCULATIONS.md`, `ENGINE_SPEC.md` and others) stay in the repo and are not published.
> Language: **English**. Format: **Markdown** in this folder (diagrams in Mermaid), plus **Excel** (`.xlsx`) for the table-heavy documents.

## Documentation set

Written in this order; each builds on the ones above it.

| # | Document | File | Status |
|---|---|---|---|
| 1 | Requirements Definition | `01-requirements.md` | Draft 2026-12-12 (v1.2) |
| 2 | Tech Stack | `02-tech-stack.md` | Draft 2026-12-11 |
| 3 | Business Flow | `03-business-flow.md` | Draft 2026-12-10 |
| 4 | Screen Transitions | `04-screen-transitions.md` | Draft 2026-12-12 (v1.2) |
| 5 | Figma design (updated to the requirements) | Figma + `05-design.md` (links and notes) | Draft 2026-12-12 |
| 6 | Specification Rules List (every rule with an ID) | `06-specification-rules.xlsx` | Not started |
| 7 | Calculation Rules (same rule IDs) | `07-calculation-rules.md` (from `CALCULATIONS.md`) | Not started |
| 8 | ER Diagram | `08-er-diagram.md` (from `DATABASE.md`) | Not started |
| 9 | Database Table Definitions | `09-table-definitions.xlsx` | Not started |
| 10 | Field Definitions / Field List | `10-field-list.xlsx` | Not started |
| 11 | API Specification | `11-api-specification.md` | Not started |

## Existing documents

They feed the set above and will be merged into it, then retired or kept as background:

| File | Becomes part of |
|---|---|
| `archive/PROJECT_SUMMARY_FOR_AI_AGENTS.md`, `archive/docs_APP_FEATURES.md` | 1 Requirements (done) |
| `ENGINE_SPEC.md` (plans, owner decisions, principles) | 1, 6 |
| `DATA_PLAN.md` (own calculations, second data source; proposal) | 2, 7, 11 |
| `CALCULATIONS.md` (as-built maths) | 7 |
| `DATABASE.md` (ER draft) | 8, 9 |
| `archive/docs_INVESTMENT_PHILOSOPHY.md`, `archive/docs_MASTER_PARAMETERS.md` | 6, 7 (background) |
| `archive/docs_PROJECT_KNOWLEDGE_BASE.md`, `archive/docs_PITCH_DECK.md`, `archive/STATE_LOG.md` | Background |
