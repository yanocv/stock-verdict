import type { SearchSuggestion } from '@/lib/search/suggestions';
import { normalizeTicker } from '@/lib/tickers';

/**
 * Characters a search may contain: letters of any script (Toyota, トヨタ, Nestlé),
 * digits, spaces and the punctuation found in tickers and company names
 * (7203.T, BRK-B, AT&T, Macy's, 日本電信電話・NTT).
 */
const ALLOWED_CHAR = /[\p{L}\p{N}\s.\-&'’,()・]/u;

/** The first character a search may not contain (shown in the error), or null when the text is fine */
export function invalidSearchChar(query: string): string | null {
  for (const ch of query) {
    if (!ALLOWED_CHAR.test(ch)) {
      return ch;
    }
  }
  return null;
}

/** Tokyo tickers without the ".T": "7203.T" → "7203" (how the app lists them) */
export function displayTicker(ticker: string): string {
  return ticker.replace(/\.T$/i, '');
}

/** Whether the text is this ticker typed in full: AAPL, or 7203 or 7203.T for 7203.T (any case, full-width too) */
export function isExactTicker(query: string, ticker: string): boolean {
  const text = query.normalize('NFKC').trim().toUpperCase();
  return ticker.toUpperCase() === text || displayTicker(ticker).toUpperCase() === text;
}

/** Variant kanji in official names that people type in the common form (髙島屋 → 高島屋) */
const KANJI_VARIANTS: Readonly<Record<string, string>> = { 髙: '高', 﨑: '崎' };

/** Small kana and their full-size forms, which some readings use instead (フイナンシヤル for フィナンシャル) */
const SMALL_KANA = 'ァィゥェォッャュョヮヵヶ';
const FULL_KANA = 'アイウエオツヤユヨワカケ';

/**
 * Japanese text as it is compared, by the search boxes (CALCULATIONS §1.3) and
 * the screener's filter (§7.6): NFKC (ＵＦＪ → UFJ, ｿﾆｰ → ソニー), repeat
 * marks spelled out (いすゞ → いすず), variant kanji in the common form,
 * hiragana as katakana (とよた → トヨタ), small kana as full-size ones (ッ → ツ),
 * lower case, and no ー, spaces or punctuation (三菱UFJフィナンシャル・グループ
 * → 三菱ufjフイナンシヤルグルプ), so a reading matches however its kana are written.
 */
export function japaneseKey(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/(.)([ゝゞヽヾ])/gu, (_, kana: string, mark: string) => kana + ('ゞヾ'.includes(mark) ? `${kana}\u3099`.normalize('NFC') : kana))
    .replace(/[髙﨑]/gu, (k) => KANJI_VARIANTS[k] ?? k)
    .replace(/[\u3041-\u3096]/gu, (h) => String.fromCodePoint(h.codePointAt(0)! + 0x60))
    .replace(/[ァィゥェォッャュョヮヵヶ]/gu, (k) => FULL_KANA[SMALL_KANA.indexOf(k)] ?? k)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]|ー/gu, '');
}

export type SearchPick = { ticker: string; name: string | null };

/**
 * The suggestion Enter or "Check" opens when none is highlighted: the one whose
 * ticker is exactly what was typed (AAPL, 7203 for 7203.T), else the top one (a
 * company name such as "Toyota" opens 7203.T); -1 when there are none.
 */
export function defaultPickIdx(query: string, suggestions: SearchSuggestion[]): number {
  const exact = suggestions.findIndex((s) => isExactTicker(query, s.ticker));
  return exact >= 0 ? exact : suggestions.length > 0 ? 0 : -1;
}

/**
 * What a search box opens (CALCULATIONS §1.3): the highlighted suggestion, else
 * the default one (`defaultPickIdx`), else the text as typed, normalised
 * (`normalizeTicker`: 7203 → 7203.T, full-width ７２０３ too) when suggestions
 * aren't loaded or none were found.
 */
export function pickSearch(query: string, suggestions: SearchSuggestion[], activeIdx: number): SearchPick | null {
  const text = query.trim();
  if (!text) {
    return null;
  }
  const chosen = suggestions[activeIdx >= 0 ? activeIdx : defaultPickIdx(text, suggestions)];
  return chosen ? { ticker: chosen.ticker, name: chosen.name } : { ticker: normalizeTicker(text), name: null };
}
