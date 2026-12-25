---
layout: home

hero:
  name: KabuCheck
  text: A clear verdict on any US or Japanese stock
  tagline: BUY, WAIT or AVOID, with a score, a fair value, a buy price and exit levels. Every number explained in plain language.
  actions:
    - theme: brand
      text: Try it live
      link: https://kabucheck-three.vercel.app
    - theme: alt
      text: Read the docs
      link: /01-requirements
    - theme: alt
      text: Business flow
      link: /03-business-flow
    - theme: alt
      text: GitHub
      link: https://github.com/yanocv/stock-verdict

features:
  - title: Quality before price
    details: A stock only gets BUY when the business passes a quality check. Cheapness alone never does.
  - title: Explained, not a black box
    details: Every score shows its inputs, thresholds and reasons, and the AI summary puts them in plain words.
  - title: Japan and the US
    details: Official Japanese filings (EDINET) correct unofficial data. English, Japanese and Portuguese.
  - title: Tested against the market
    details: Every month's BUY picks are tracked against TOPIX with fixed rules, so the engine's record is public.
---

## How it works

```mermaid
flowchart LR
    U([User]) -->|ticker| W[Next.js app]
    W --> E[Verdict engine<br/>scores, gates, fair value]
    E <--> Y[(Yahoo Finance)]
    E <--> ED[(EDINET<br/>official filings)]
    E --> DB[(Database<br/>verdict history,<br/>portfolio, alerts)]
    E --> AI[Claude API<br/>plain-language summary]
    E -->|BUY / WAIT / AVOID| W
```

## Built with

Next.js · TypeScript · Tailwind CSS · TanStack Query · Zod · Vitest · PostgreSQL · Claude API · VitePress

::: info Disclaimer
KabuCheck provides information, not financial advice.
:::
