---
aside: false
---

# 業務フロー図

| 項目 | 内容 |
| --- | --- |
| ドキュメント | 03 業務フロー図 |
| 版数 | 1.1 |
| 更新日 | 2026-12-10 |
| 作成者 | 矢野 勇人（PM） |
| 原文 | [英語版 v1.1](../03-business-flow.md) の翻訳 |
| 前提 | [01 要件定義書](./01-requirements.md) |

投資のアイデアを見つけてから、過去の判断を振り返るまで、ユーザーと KabuCheck がどう連携するかを示します。列は関係する人とシステム、行は流れの段階です。図をクリックすると、原寸で開きます。

::: tip 図の編集
各図は `docs/public/ja/diagrams/` にある `.drawio.svg` ファイルで、画像と編集可能な draw.io ファイルを兼ねています。draw.io、または VS Code の Draw.io Integration 拡張機能で開いて保存すると、ページに反映されます。
:::

## 投資のサイクル

会員が銘柄ごとに繰り返す流れです。アイデアを見つけ、チェックし、判断し、保有し、振り返ります。以降の図は、それぞれの段階の詳細です。

<a href="/stock-verdict/ja/diagrams/investment-cycle.drawio.svg" target="_blank"><img src="/ja/diagrams/investment-cycle.drawio.svg" alt="業務フロー図：投資のサイクル"></a>

## 銘柄チェック

銘柄を入力してから判定が表示されるまでの流れです。ゲストと会員は同じ流れで、会員が設定を変更している場合はその設定を使います。

<a href="/stock-verdict/ja/diagrams/stock-check.drawio.svg" target="_blank"><img src="/ja/diagrams/stock-check.drawio.svg" alt="業務フロー図：銘柄チェック"></a>

- 判定は直近の取引日の終値で行うため、日中に判定は変わりません。
- データ源が使えない場合も、内容を減らし、その旨を明示して判定を表示します。
- AI の要約が判定の表示を遅らせることはありません。AI サービスが使えない場合は、要約なしで判定を表示します。

## 会員登録とログイン

ゲストが会員になるまでの流れです。会員機能（ウォッチリスト、アラート、保有銘柄）を使おうとしたゲストは、ログイン後にその画面に戻ります。

<a href="/stock-verdict/ja/diagrams/signup-login.drawio.svg" target="_blank"><img src="/ja/diagrams/signup-login.drawio.svg" alt="業務フロー図：会員登録とログイン"></a>

## 保有とアラート

取引終了後に、KabuCheck が会員の保有銘柄とウォッチリストについて確認する内容と、会員の対応です。アラートは会員自身のルールとリスクの水準を伝えるもので、売買を指示するものではありません。

<a href="/stock-verdict/ja/diagrams/holding-alerts.drawio.svg" target="_blank"><img src="/ja/diagrams/holding-alerts.drawio.svg" alt="業務フロー図：保有とアラート"></a>

## 分析設定のカスタマイズ

会員が判定方法を変更し、保存前に影響を確認する流れです。過去の判定は当時の設定とともに保存されるため、判定が変わった理由が市場の変化なのか、自分の設定の変更なのかを区別できます。

<a href="/stock-verdict/ja/diagrams/custom-settings.drawio.svg" target="_blank"><img src="/ja/diagrams/custom-settings.drawio.svg" alt="業務フロー図：分析設定のカスタマイズ"></a>
