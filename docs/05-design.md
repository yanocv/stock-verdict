# Design

| Item | Value |
| --- | --- |
| Document | 05 Design |
| Version | 1.1 |
| Updated | 2026-12-25 |
| Owner | Hayato Yano (PM) |
| Based on | [01 Requirements Definition](./01-requirements.md), [04 Screen Transitions](./04-screen-transitions.md) |

The detailed design of every KabuCheck screen, made in Figma. Developers build from it screen by screen, in the order in section 4.

<a class="demo-open" href="https://www.figma.com/design/IXTsSLYcYgY8vC7BAqTlh6" target="_blank" rel="noopener">Open the design in Figma ↗</a>

::: tip How to read the file
Each screen is one row. Its states run left to right in the order a user meets them (empty → typing → error → success). The next screen in the flow is in the row below. Every frame has a caption: what triggers it and where it goes next.
:::

## 1. Pages in the file

| Page | What it holds |
| --- | --- |
| 00 Common | Foundations (colours, type, spacing), Parts (components), Rules of behaviour, Screen index |
| 01 Open to everyone | Home, Stock check, Screener, How it works, Simulator, Track record, Terms and privacy, error pages, mobile; section ⑥ holds the wide layout of Home, Stock check, Screener, Track record and Simulator in light and dark (2026-12-13) |
| 02 Members | Sign up and log in (email and Google), emails, My Page, Watchlist, Portfolio, Alerts, Investment rules, Verdict history, Analysis settings, Account, mobile |

## 2. Foundations

Colours, text styles, spacing and radius are Figma variables and styles. In code, each one maps to a theme variable in `src/app/globals.css`, for example `color/bg/primary` → `--primary` and `color/verdict/buy` → `--buy`.

| Token | Value | Use |
| --- | --- | --- |
| Primary | `#1D4ED8` | Main buttons, links, selected items |
| Text | `#111827` / `#4B5563` | Body text / secondary text |
| Page and borders | `#F6F7F9` / `#E4E7EC` | Page background / card borders |
| Up and down | `#047857` / `#B91C1C` | Price up, checks passed / price down, errors |
| BUY | `#D1FAE5` on `#065F46` | Verdict pill |
| WAIT | `#FEF3C7` on `#92400E` | Verdict pill |
| AVOID | `#FEE2E2` on `#991B1B` | Verdict pill |

- **Type:** Inter for Latin text, Noto Sans JP for Japanese. Title 24, heading 18, body 14, caption 12. Numbers use tabular figures.
- **Layout:** desktop frames are 1440 wide with 32 px side padding; on wider screens the content grows to 1,680 px and then stays centred. Stock check, Screener and Track record use a main column plus a side panel that stays in view while scrolling (440, 400 and 420 px); below 1,024 px the panel moves on top. Mobile frames are 390 wide with 16 px padding; the layout switches at 768 px.
- **Dark mode:** every colour variable has a dark value in the collection "KabuCheck Dark", with the same names. The free Figma plan allows one mode per collection, so dark lives in its own collection instead of a second mode; in code it is one `.dark` block in `globals.css`. A button next to EN / JA / PT in the header opens a menu of **Light / Dark / System** (#45, 2026-12-25); the button shows the icon of the choice (sun, moon, screen) and is read as "Theme: System". The mobile menu has a three-way switch instead, under the language switch. **System is the default** (owner, 2026-12-14) and follows the device's light / dark setting, also when it changes while the page is open. A chosen Light or Dark is saved in the browser and overrides the device; choosing System clears it. A small script in `<head>` applies the choice before the page is painted, so the wrong theme never flashes. Components use only the tokens (no `dark:` classes), so charts, sparklines, bars and verdict pills switch too (#35, 2026-12-14).

Each Figma variable and its CSS variable (Tailwind class = the name without `--`, e.g. `bg-primary`, `text-up`, `h-control-m`, `shadow-card`, `text-body`):

| Figma variable | CSS variable |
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
| `color/verdict/buy` · `wait` · `avoid` (fill / text) | `--buy` / `--buy-foreground` · `--wait` / `--wait-foreground` · `--avoid` / `--avoid-foreground` |
| `color/chart/range` · `accent` | `--chart-range` · `--chart-accent` |
| price chart lines (no Figma variable yet; 2026-12-13) | `--chart-price` (= text/link), `--chart-price-fill` (= bg/info), `--chart-sma50` amber, `--chart-sma200` (= text/placeholder), `--chart-fair` (= text/up) |
| score bar, middle band (no Figma variable yet; 2026-12-13) | `--score-fair` amber (screener score 4–7; 7+ uses `--up`, under 4 `--down`) |
| `radius/sm` · `md` · `lg` · `xl` · `full` | `--radius-sm` 6 · `--radius-md` 8 · `--radius-lg` 12 · `--radius-xl` 14 · `rounded-full` |
| `size/control-l` · `control-m` · `control-s` · `input` | `--spacing-control-l` 44 · `--spacing-control-m` 36 · `--spacing-control-s` 32 · `--spacing-input` 40 |
| `size/header` · `page-padding` (mobile 56 / 16) | `--size-header` (`--spacing-header`, `-mobile`) · `--size-page-padding` (`--spacing-page`, `-mobile`) |
| Effects Card · Popover · Dialog · Focus ring | `--shadow-card` · `--shadow-popover` · `--shadow-dialog` · 3 px `--focus-ring` on `:focus-visible` |
| Text Display · Score · Title · Heading · Subheading | `--text-display` · `--text-score` · `--text-title` · `--text-heading` · `--text-subheading` |
| Text Body · Note · Caption · Label | `--text-body` · `--text-note` · `--text-caption` · `--text-label` (size, line height, spacing, weight together) |

Light and dark values (#35, 2026-12-14). Every text colour reaches 4.5:1 on the backgrounds it is used on, except the placeholder (3.7:1 on a card; WCAG does not count placeholders). In dark the primary button gets lighter on hover (#60A5FA), so its dark text stays at 6.9:1:

| Figma variable | Light | Dark |
| --- | --- | --- |
| `color/bg/page` · `surface` · `subtle` · `hover` | #F6F7F9 · #FFFFFF · #F1F3F6 · #F9FAFB | #0B0F17 · #131A26 · #182030 · #1A2230 |
| `color/bg/primary` · `primary-hover` · `danger` · `disabled` · `skeleton` | #1D4ED8 · #1E40AF · #B91C1C · #E5E7EB · #EEF0F3 | #3B82F6 · #60A5FA · #DC2626 · #273041 · #1E2633 |
| `color/bg/info` · `success` · `warning` · `error` | #EEF2FF · #ECFDF5 · #FFFBEB · #FEF2F2 | #1B2A4D · #0E2A22 · #2A2211 · #2A1719 |
| `color/text/default` · `muted` · `subtle` · `placeholder` | #111827 · #4B5563 · #6B7280 · #9CA3AF | #E6E8EC · #A3ABB8 · #8A93A3 · #6B7484 |
| `color/text/link` · `up` · `down` · `warning` | #1D4ED8 · #047857 · #B91C1C · #B45309 | #60A5FA · #34D399 · #F87171 · #FBBF24 |
| `color/border/default` · `strong` | #E4E7EC · #D0D5DD | #263042 · #334155 |
| `color/verdict/buy` · `wait` · `avoid` (fill / text) | #D1FAE5/#065F46 · #FEF3C7/#92400E · #FEE2E2/#991B1B | #0F3A2D/#6EE7B7 · #3A2C0C/#FCD34D · #3D1717/#FCA5A5 |
| `text/on-primary` · `bg/inverse` (toasts) · `border/focus` · `focus-ring` — derived: white on the dark primary is only 3.7:1, so the mockups use dark text | #FFFFFF · #111827 · #1D4ED8 · #DBEAFE | #131A26 · #E6E8EC · #60A5FA · #1E3A8A |
| `border/info` · `success` · `warning` · `error-soft` — derived (warning from the mockup) | #C7D2FE · #A7F3D0 · #FDE68A · #FECACA | #2B3F6E · #1F5A45 · #5A4614 · #5A2326 |
| `text/on-info` · `on-success` · `on-warning` · `on-error` — derived | #1E3A8A · #065F46 · #78350F · #7F1D1D | #AFC4FF · #A7F3D0 · #FDE68A · #FECACA |
| price chart: price · fill · 200-day · fair value · 50-day | #1D4ED8 · #EEF2FF · #9CA3AF · #047857 · #F59E0B | #3B82F6 · #142031 · #6B7484 · #34D399 · #F59E0B |

Values marked derived have no variable in the Figma collection; they come from the dark mockups or were picked for contrast, and are commented in `globals.css`. The score-part bars (Why this verdict) use `--chart-1` … `--chart-6`, a 500 shade in light and a 400 shade in dark. Dialog and menu backdrops use `--overlay`.

## 3. Components

Every screen is built only from these parts. Each part maps to a shadcn component (`src/components/ui`) or a shared component (`src/components/common`).

| Group | Parts |
| --- | --- |
| Buttons | Button (Primary, Secondary, Ghost, Danger; sizes L, M, S; Default, Hover, Disabled, Loading), Icon button, Text link, Google button |
| Inputs | Input, Field (label + input + help or error), Select, Menu, Menu item |
| Choices | Checkbox, Radio, Toggle, Segmented control, Slider |
| Status | Verdict pill, Tag, Change, Avatar, Tooltip, Skeleton, Progress bar, Data badge (Saved, Sample, Your settings) |
| Messages | Alert (Info, Success, Warning, Error), Toast, Dialog, Overlay, Empty state, Error state |
| Navigation | Header (logged out, member), Mobile header, Footer, Tabs, Pagination, Side menu item, Logo |
| Data display | Card, Stat tile, Key-value row, Check row, Table cell, Price-value bar, Score row, Step |

Icons come from Lucide, the same set the app uses, at 16 px.

## 4. Screens, in build order

| Order | Screen | Who | States drawn |
| --- | --- | --- | --- |
| 1 | Home | Everyone | Default, typing with suggestions, invalid input, checking |
| 2 | Stock check | Everyone | Loading; BUY, WAIT, AVOID; not enough data, not found, live data down, AI summary failed; the four tabs; watchlist, add holding and add alert with their results; member view; US stock |
| 3 | Screener | Everyone | Saved scan, scanning, filter, no results, partly failed, member list picker |
| 4 | How it works | Everyone | Simple, with formulas |
| 5 | Simulator | Everyone | Empty, error, result |
| 6 | Track record | Everyone | Building up, with results |
| 7 | Terms and privacy | Everyone | Terms of use, privacy policy |
| 8 | Sign up | Not logged in | Empty, errors, email already registered, sending, check your email, confirmed; with Google |
| 9 | Log in | Not logged in | Empty, wrong format, wrong password, locked, logging in, after a reset; with Google |
| 10 | Reset password | Not logged in | Request, error, sent, new password, errors, link expired; three emails |
| 11 | My Page | Member | First visit, with data, account menu, logged out |
| 12 | Watchlist | Member | Empty, list, removed with undo, add stock |
| 13 | Portfolio | Member | Empty, holdings, record a sale, delete, deleted with undo, edit holding |
| 14 | Alerts | Member | Empty, active, edit, reached |
| 15 | Investment rules | Member | Default, edited, error, leave without saving, saved |
| 16 | Verdict history | Member | Empty, list |
| 17 | Analysis settings | Member | Default, edited with preview, error, saved, your formulas, formula error |
| 18 | Account | Member | Default, password errors, delete account, deleted |

Plus eight full-page errors (404, 401, 403, 429, 500, 503, 504, offline) and eight mobile screens.

## 5. Rules of behaviour

A frame shows one moment; these rules cover the rest. The full list is on page 00 Common.

- **Input errors:** in red under the field. Format is checked when leaving the field, missing fields on submit, and focus moves to the first error.
- **Server errors:** at the top of the card before login, as a red toast after login. One failed card never breaks the rest of the page.
- **Loading:** a thin bar under the header and skeletons in the content. The header never reloads.
- **Toasts:** bottom left, closed after 4 seconds. Errors stay until closed. Deletes offer Undo for 6 seconds.
- **Numbers:** ¥1,291 and $231.40, percent with one decimal, + in green and − in red, dates as YYYY-MM-DD.
- **Verdicts** always show the word, never colour alone. Saved data is always labelled as saved.
- **Alerts** describe the member's own rule ("Your 10% trailing stop was reached"), never "sell now".

## 6. Not drawn on purpose

- **Japanese and Portuguese copies of every frame:** the texts come from the translation files. Portuguese is the longest and was used to check that key screens fit.
- **Mobile versions of every screen:** they follow the mobile frames and the layout rules.
- **Hover and focus states on every screen:** they come from the components.
- **Google's own sign-in window:** it is Google's page.
