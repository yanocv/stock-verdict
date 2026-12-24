# デザイン

| 項目 | 内容 |
| --- | --- |
| ドキュメント | 05 デザイン |
| 版数 | 1.1 |
| 更新日 | 2026-12-25 |
| 作成者 | 矢野 勇人（PM） |
| 原文 | [英語版 v1.1](../05-design.md) の翻訳 |
| 前提 | [01 要件定義書](./01-requirements.md)、[04 画面遷移図](./04-screen-transitions.md) |

KabuCheck のすべての画面の詳細デザイン（Figma）です。開発者は 4 章の順番で、画面ごとに実装します。

<a class="demo-open" href="https://www.figma.com/design/IXTsSLYcYgY8vC7BAqTlh6" target="_blank" rel="noopener">Figma でデザインを開く ↗</a>

::: tip ファイルの見方
1 つの画面が 1 行です。状態は、ユーザーが出会う順に左から右へ並びます（未入力 → 入力中 → エラー → 完了）。フローの次の画面はその下の行にあります。すべてのフレームに、何がきっかけで表示され、次にどこへ進むかの説明があります。
:::

## 1. ファイルのページ構成

| ページ | 内容 |
| --- | --- |
| 00 Common | ファンデーション（色、文字、余白）、パーツ（コンポーネント）、動作ルール、画面一覧 |
| 01 Open to everyone | ホーム、銘柄チェック、スクリーナー、判定のしくみ、シミュレーター、比較実績、利用規約・プライバシーポリシー、エラー画面、モバイル。セクション⑥にホーム、銘柄チェック、スクリーナー、比較実績、シミュレーターのワイドレイアウト（ライト・ダーク、2026-12-13） |
| 02 Members | 会員登録とログイン（メールと Google）、メール、マイページ、ウォッチリスト、ポートフォリオ、アラート、投資ルール、判定履歴、分析設定、アカウント、モバイル |

## 2. ファンデーション

色、文字スタイル、余白、角丸は Figma の変数とスタイルで定義しています。コードでは `src/app/globals.css` のテーマ変数に対応します（例：`color/bg/primary` → `--primary`、`color/verdict/buy` → `--buy`）。

| トークン | 値 | 用途 |
| --- | --- | --- |
| プライマリ | `#1D4ED8` | メインボタン、リンク、選択中の項目 |
| 文字 | `#111827` / `#4B5563` | 本文 / 補足 |
| 背景と枠線 | `#F6F7F9` / `#E4E7EC` | ページの背景 / カードの枠線 |
| 上昇と下落 | `#047857` / `#B91C1C` | 上昇、条件を満たす / 下落、エラー |
| 買い | `#D1FAE5` に `#065F46` | 判定のラベル |
| 様子見 | `#FEF3C7` に `#92400E` | 判定のラベル |
| 回避 | `#FEE2E2` に `#991B1B` | 判定のラベル |

- **文字：** 欧文は Inter、日本語は Noto Sans JP。タイトル 24、見出し 18、本文 14、注記 12。数字は等幅数字。
- **レイアウト：** デスクトップは幅 1440、左右 32 px の余白。より広い画面では内容が 1,680 px まで広がり、その先は中央に置く。銘柄チェック、スクリーナー、比較実績はメインの列と、スクロールしても見え続けるサイドパネル（440、400、420 px）で構成し、1,024 px 未満ではパネルを上に移す。モバイルは幅 390、余白 16 px。768 px で切り替える。
- **ダークモード：** すべての色の変数に、同じ名前でダーク用の値をコレクション「KabuCheck Dark」に持つ。Figma の無料プランはコレクションあたり 1 モードのため、2 つ目のモードではなく別のコレクションにしている。コードでは `globals.css` の `.dark` ブロック 1 つ。ヘッダーの EN / JA / PT の隣のボタンで **ライト / ダーク / システム** のメニューを開く（#45、2026-12-25）。ボタンには選んだテーマのアイコン（太陽、月、画面）を表示し、読み上げは「テーマ：システム」。モバイルのメニューでは、言語の切り替えの下に 3 択のスイッチを置く。**既定はシステム**（オーナー、2026-12-14）で、端末のライト / ダークの設定に従い、ページを開いたまま設定が変わっても追従する。ライトかダークを選ぶとブラウザに保存し、端末の設定より優先する。システムを選ぶと保存した選択を消す。`<head>` の小さなスクリプトが描画前に適用するため、違うテーマが一瞬表示されることはない。部品はトークンだけを使い（`dark:` クラスは使わない）、チャート、スパークライン、バー、判定のラベルも切り替わる（#35、2026-12-14）。

Figma の変数と CSS 変数の対応（Tailwind のクラス名は `--` を外した名前：`bg-primary`、`text-up`、`h-control-m`、`shadow-card`、`text-body` など）：

| Figma の変数 | CSS 変数 |
| --- | --- |
| `color/bg/page` · `surface` · `subtle` · `hover` · `disabled` | `--background` · `--card` (`--popover`) · `--subtle` (`--muted`, `--secondary`) · `--hover` · `--disabled` |
| `color/bg/primary` · `primary-hover` · `danger` · `inverse` | `--primary` · `--primary-hover` · `--destructive` · `--inverse` |
| `color/bg/skeleton` · `changed` | `--skeleton` · `--changed` |
| `color/bg/info` · `success` · `warning` · `error` | `--info` · `--success` · `--warning-bg` · `--error` |
| `color/text/default` · `muted` · `subtle` · `placeholder` | `--foreground` · `--muted-foreground` · `--subtle-foreground` · `--placeholder` |
| `color/text/on-primary` · `link` · `up` · `down` · `warning` | `--primary-foreground` · `--link` · `--up` · `--down` · `--warning` |
| `color/text/on-info` · `on-success` · `on-warning` · `on-error` | `--info-foreground` · `--success-foreground` · `--warning-foreground` · `--error-foreground` |
| `color/border/default` · `strong` · `focus` · `focus-ring` · `error` | `--border` · `--border-strong` (`--input`) · `--ring` · `--focus-ring` · `--border-error` |
| `color/border/info` · `success` · `warning` · `error-soft` | `--info-border` · `--success-border` · `--warning-border` · `--error-border` |
| `color/verdict/buy` · `wait` · `avoid` (塗り / 文字) | `--buy` / `--buy-foreground` · `--wait` / `--wait-foreground` · `--avoid` / `--avoid-foreground` |
| `color/chart/range` · `accent` | `--chart-range` · `--chart-accent` |
| 株価チャートの線（Figma 変数はまだなし、2026-12-13） | `--chart-price`（= text/link）、`--chart-price-fill`（= bg/info）、`--chart-sma50` アンバー、`--chart-sma200`（= text/placeholder）、`--chart-fair`（= text/up） |
| スコアのバー、中間帯（Figma 変数はまだなし、2026-12-13） | `--score-fair` アンバー（スクリーナーのスコア 4〜7。7 以上は `--up`、4 未満は `--down`） |
| `radius/sm` · `md` · `lg` · `xl` · `full` | `--radius-sm` 6 · `--radius-md` 8 · `--radius-lg` 12 · `--radius-xl` 14 · `rounded-full` |
| `size/control-l` · `control-m` · `control-s` · `input` | `--spacing-control-l` 44 · `--spacing-control-m` 36 · `--spacing-control-s` 32 · `--spacing-input` 40 |
| `size/header` · `page-padding` (モバイル 56 / 16) | `--size-header` (`--spacing-header`, `-mobile`) · `--size-page-padding` (`--spacing-page`, `-mobile`) |
| エフェクト Card · Popover · Dialog · Focus ring | `--shadow-card` · `--shadow-popover` · `--shadow-dialog` · 3 px `--focus-ring`（`:focus-visible` 時） |
| 文字スタイル Display · Score · Title · Heading · Subheading | `--text-display` · `--text-score` · `--text-title` · `--text-heading` · `--text-subheading` |
| 文字スタイル Body · Note · Caption · Label | `--text-body` · `--text-note` · `--text-caption` · `--text-label` （サイズ、行の高さ、字間、太さをまとめて指定） |

ライトとダークの値（#35、2026-12-14）。文字の色は使われる背景に対してすべて 4.5:1 以上。例外はプレースホルダー（カード上で 3.7:1。WCAG の対象外）。ダークではメインボタンにポインターを載せると明るくなり（#60A5FA）、暗い文字は 6.9:1 を保つ：

| Figma 変数 | ライト | ダーク |
| --- | --- | --- |
| `color/bg/page` · `surface` · `subtle` · `hover` | #F6F7F9 · #FFFFFF · #F1F3F6 · #F9FAFB | #0B0F17 · #131A26 · #182030 · #1A2230 |
| `color/bg/primary` · `primary-hover` · `danger` · `disabled` · `skeleton` | #1D4ED8 · #1E40AF · #B91C1C · #E5E7EB · #EEF0F3 | #3B82F6 · #60A5FA · #DC2626 · #273041 · #1E2633 |
| `color/bg/info` · `success` · `warning` · `error` | #EEF2FF · #ECFDF5 · #FFFBEB · #FEF2F2 | #1B2A4D · #0E2A22 · #2A2211 · #2A1719 |
| `color/text/default` · `muted` · `subtle` · `placeholder` | #111827 · #4B5563 · #6B7280 · #9CA3AF | #E6E8EC · #A3ABB8 · #8A93A3 · #6B7484 |
| `color/text/link` · `up` · `down` · `warning` | #1D4ED8 · #047857 · #B91C1C · #B45309 | #60A5FA · #34D399 · #F87171 · #FBBF24 |
| `color/border/default` · `strong` | #E4E7EC · #D0D5DD | #263042 · #334155 |
| `color/verdict/buy` · `wait` · `avoid` (fill / text) | #D1FAE5/#065F46 · #FEF3C7/#92400E · #FEE2E2/#991B1B | #0F3A2D/#6EE7B7 · #3A2C0C/#FCD34D · #3D1717/#FCA5A5 |
| `text/on-primary` · `bg/inverse`（トースト） · `border/focus` · `focus-ring` — 補完：ダークのメインボタンに白い文字は 3.7:1 のため、モックアップは暗い文字 | #FFFFFF · #111827 · #1D4ED8 · #DBEAFE | #131A26 · #E6E8EC · #60A5FA · #1E3A8A |
| `border/info` · `success` · `warning` · `error-soft` — 補完（warning はモックアップから） | #C7D2FE · #A7F3D0 · #FDE68A · #FECACA | #2B3F6E · #1F5A45 · #5A4614 · #5A2326 |
| `text/on-info` · `on-success` · `on-warning` · `on-error` — 補完 | #1E3A8A · #065F46 · #78350F · #7F1D1D | #AFC4FF · #A7F3D0 · #FDE68A · #FECACA |
| 株価チャート：株価 · 塗り · 200 日 · 適正価格 · 50 日 | #1D4ED8 · #EEF2FF · #9CA3AF · #047857 · #F59E0B | #3B82F6 · #142031 · #6B7484 · #34D399 · #F59E0B |

「補完」の値は Figma のコレクションに変数がなく、ダークのモックアップから取るか、コントラストで選んだもの。`globals.css` にコメントで記す。スコアの内訳のバー（判定の理由）は `--chart-1` 〜 `--chart-6`（ライトは 500、ダークは 400 の色）。ダイアログとメニューの背景は `--overlay`。

## 3. コンポーネント

すべての画面はこのパーツだけで作ります。各パーツは shadcn のコンポーネント（`src/components/ui`）または共通コンポーネント（`src/components/common`）に対応します。

| グループ | パーツ |
| --- | --- |
| ボタン | Button（Primary、Secondary、Ghost、Danger／サイズ L・M・S／通常・ホバー・無効・送信中）、アイコンボタン、テキストリンク、Google ボタン |
| 入力 | Input、Field（ラベル＋入力欄＋補足またはエラー）、Select、Menu、Menu item |
| 選択 | チェックボックス、ラジオボタン、トグル、セグメント、スライダー |
| 状態表示 | 判定ラベル、タグ、変化率、アバター、ツールチップ、スケルトン、プログレスバー、データバッジ（保存データ、サンプル、自分の設定） |
| メッセージ | アラート（情報、成功、警告、エラー）、トースト、ダイアログ、オーバーレイ、空の状態、エラー状態 |
| ナビゲーション | ヘッダー（未ログイン、会員）、モバイルのヘッダー、フッター、タブ、ページ送り、サイドメニュー、ロゴ |
| データ表示 | カード、数値タイル、項目と値の行、条件の行、表のセル、価格と価値のバー、スコアの行、ステップ |

アイコンはアプリと同じ Lucide（16 px）です。

## 4. 画面（実装の順番）

| 順番 | 画面 | 対象 | 描いた状態 |
| --- | --- | --- | --- |
| 1 | ホーム | 全員 | 通常、入力中の候補表示、入力エラー、チェック中 |
| 2 | 銘柄チェック | 全員 | 読み込み中、買い・様子見・回避、データ不足、見つからない、ライブデータ停止、AI 要約の失敗、4 つのタブ、ウォッチリスト・保有銘柄の追加・アラートの追加とその結果、会員の表示、米国株 |
| 3 | スクリーナー | 全員 | 保存済みのスキャン、スキャン中、絞り込み、該当なし、一部失敗、会員のリスト選択 |
| 4 | 判定のしくみ | 全員 | 通常、計算式あり |
| 5 | シミュレーター | 全員 | 未入力、エラー、結果 |
| 6 | 比較実績 | 全員 | 集計前、結果あり |
| 7 | 利用規約・プライバシーポリシー | 全員 | 利用規約、プライバシーポリシー |
| 8 | 会員登録 | 未ログイン | 未入力、エラー、登録済みのメール、送信中、メール確認の案内、確認完了、Google |
| 9 | ログイン | 未ログイン | 未入力、形式エラー、パスワード違い、ロック、ログイン中、再設定の後、Google |
| 10 | パスワード再設定 | 未ログイン | 申請、エラー、送信済み、新しいパスワード、エラー、リンク期限切れ、3 種類のメール |
| 11 | マイページ | 会員 | 初回、データあり、アカウントメニュー、ログアウト |
| 12 | ウォッチリスト | 会員 | 空、一覧、削除と取り消し、銘柄の追加 |
| 13 | ポートフォリオ | 会員 | 空、保有銘柄、売却の記録、削除、削除と取り消し、保有銘柄の編集 |
| 14 | アラート | 会員 | 空、有効、編集、発生 |
| 15 | 投資ルール | 会員 | 通常、変更中、エラー、保存せずに移動、保存完了 |
| 16 | 判定履歴 | 会員 | 空、一覧 |
| 17 | 分析設定 | 会員 | 通常、プレビュー付きの変更、エラー、保存完了、自分の計算式、計算式のエラー |
| 18 | アカウント | 会員 | 通常、パスワードのエラー、アカウント削除、削除完了 |

このほか、画面全体のエラー 8 種類（404、401、403、429、500、503、504、オフライン）とモバイル 8 画面があります。

## 5. 動作ルール

フレームが示すのは一瞬だけなので、それ以外はこのルールで決めます。全文は 00 Common ページにあります。

- **入力エラー：** 入力欄の下に赤字で表示。形式は入力欄を離れたとき、未入力は送信したときにチェックし、最初のエラーへ移動する。
- **サーバーのエラー：** ログイン前はカードの上部、ログイン後は赤いトースト。1 つのカードが失敗しても、ページのほかの部分は表示する。
- **読み込み：** ヘッダーの下に細いバー、内容はスケルトン。ヘッダーは再読み込みしない。
- **トースト：** 左下に 4 秒表示。エラーは閉じるまで表示。削除には 6 秒間「元に戻す」を出す。
- **数値：** ¥1,291、$231.40、パーセントは小数 1 桁、上昇は緑の＋、下落は赤の−、日付は YYYY-MM-DD。
- **判定**は色だけでなく必ず言葉で示す。保存データは必ず「保存データ」と表示する。
- **アラート**は会員自身のルールとして書く（「10% のトレーリングストップに達しました」）。「今すぐ売る」とは書かない。

## 6. あえて描いていないもの

- **すべてのフレームの日本語版・ポルトガル語版：** 文言は翻訳ファイルから表示する。最も長いポルトガル語で主要な画面に収まることを確認した。
- **すべての画面のモバイル版：** モバイルのフレームとレイアウトのルールに従う。
- **すべての画面のホバー・フォーカス状態：** コンポーネントで決まる。
- **Google のログイン画面：** Google のページのため。
