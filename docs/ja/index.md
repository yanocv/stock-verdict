---
layout: home

hero:
  name: KabuCheck
  text: 日米の個別株に、理由つきの明確な判定を
  tagline: 判定は「買い・様子見・回避」の 3 種類。スコア、適正価格、買い目安価格、出口の目安まで、すべての数字を平易な言葉で説明します。
  actions:
    - theme: brand
      text: ライブで試す
      link: https://kabucheck-three.vercel.app
    - theme: alt
      text: ドキュメントを読む
      link: /ja/01-requirements
    - theme: alt
      text: 業務フロー図
      link: /ja/03-business-flow
    - theme: alt
      text: GitHub
      link: https://github.com/yanocv/stock-verdict

features:
  - title: 価格より先に、事業の質
    details: 事業の質の確認を通過した銘柄だけが「買い」になります。割安なだけでは「買い」にしません。
  - title: ブラックボックスにしない
    details: すべてのスコアに入力値、しきい値、理由を表示し、AI の要約が平易な言葉でまとめます。
  - title: 日本と米国
    details: 公式の開示書類（EDINET）で非公式データを補正します。英語・日本語・ポルトガル語に対応。
  - title: 市場で検証する
    details: 毎月の「買い」銘柄を、決められたルールで TOPIX と比較し、判定エンジンの成績を公開します。
---

## しくみ

```mermaid
flowchart LR
    U([ユーザー]) -->|銘柄コード| W[Next.js アプリ]
    W --> E[判定エンジン<br/>スコア・条件・適正価格]
    E <--> Y[(Yahoo Finance)]
    E <--> ED[(EDINET<br/>有価証券報告書)]
    E --> DB[(データベース<br/>判定履歴・保有銘柄・<br/>アラート)]
    E --> AI[Claude API<br/>平易な言葉の要約]
    E -->|買い・様子見・回避| W
```

## 使用技術

Next.js · TypeScript · Tailwind CSS · TanStack Query · Zod · Vitest · PostgreSQL · Claude API · VitePress

::: info 免責事項
KabuCheck は情報の提供を目的としており、投資助言ではありません。
:::
