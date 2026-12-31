import { describe, expect, it } from 'vitest';
import type { SearchSuggestion } from '@/lib/search/suggestions';
import { defaultPickIdx, displayTicker, invalidSearchChar, isExactTicker, japaneseKey, pickSearch } from './search';

const toyota: SearchSuggestion = { ticker: '7203.T', name: 'Toyota Motor Corporation', exchange: 'Tokyo', type: 'EQUITY' };
const hino: SearchSuggestion = { ticker: '7205.T', name: 'Hino Motors', exchange: 'Tokyo', type: 'EQUITY' };

describe('invalidSearchChar', () => {
  it('accepts tickers and company names in any script', () => {
    for (const q of ['7203', '7203.T', 'BRK-B', 'AT&T', "Macy's", 'Nestlé', 'トヨタ自動車', '日本電信電話・NTT', 'Toyota Motor (Japan)']) {
      expect(invalidSearchChar(q)).toBeNull();
    }
  });

  it('returns the first symbol that is not allowed', () => {
    expect(invalidSearchChar('トヨタ7203!!')).toBe('!');
    expect(invalidSearchChar('AAPL$')).toBe('$');
    expect(invalidSearchChar('<script>')).toBe('<');
  });
});

describe('isExactTicker', () => {
  it('is the ticker typed in full, any case, with or without .T, full-width too', () => {
    expect(isExactTicker('aapl', 'AAPL')).toBe(true);
    expect(isExactTicker(' 7203 ', '7203.T')).toBe(true);
    expect(isExactTicker('7203.t', '7203.T')).toBe(true);
    expect(isExactTicker('７２０３', '7203.T')).toBe(true);
  });

  it('is not a part of a ticker or a name', () => {
    expect(isExactTicker('AAP', 'AAPL')).toBe(false);
    expect(isExactTicker('720', '7203.T')).toBe(false);
    expect(isExactTicker('Toyota', '7203.T')).toBe(false);
  });
});

describe('japaneseKey', () => {
  it('reads hiragana as katakana, half- and full-width alike, small kana as full-size', () => {
    expect(japaneseKey('とよた')).toBe('トヨタ');
    expect(japaneseKey('ﾄﾖﾀ')).toBe('トヨタ');
    expect(japaneseKey('きゃのん')).toBe(japaneseKey('キヤノン'));
    expect(japaneseKey('ＵＦＪ')).toBe('ufj');
  });

  it('spells out repeat marks and uses the common form of variant kanji', () => {
    expect(japaneseKey('いすゞ')).toBe('イスズ');
    expect(japaneseKey('髙島屋')).toBe('高島屋');
  });

  it('drops ー, spaces and punctuation', () => {
    expect(japaneseKey('三菱UFJフィナンシャル・グループ')).toBe('三菱ufjフイナンシヤルグルプ');
    expect(japaneseKey('セブン&アイ')).toBe('セブンアイ');
    expect(japaneseKey('ー ・')).toBe('');
  });
});

describe('defaultPickIdx', () => {
  const apple: SearchSuggestion = { ticker: 'AAPL', name: 'Apple Inc.', exchange: 'NASDAQ', type: 'EQUITY' };
  const appleHosp: SearchSuggestion = { ticker: 'APLE', name: 'Apple Hospitality REIT', exchange: 'NYSE', type: 'EQUITY' };

  it('prefers the suggestion whose ticker was typed, with or without .T', () => {
    expect(defaultPickIdx('aple', [apple, appleHosp])).toBe(1);
    expect(defaultPickIdx('7205', [toyota, hino])).toBe(1);
  });

  it('otherwise takes the top one, and -1 when there are none', () => {
    expect(defaultPickIdx('Apple', [apple, appleHosp])).toBe(0);
    expect(defaultPickIdx('Apple', [])).toBe(-1);
  });
});

describe('displayTicker', () => {
  it('drops the Tokyo suffix only', () => {
    expect(displayTicker('7203.T')).toBe('7203');
    expect(displayTicker('AAPL')).toBe('AAPL');
    expect(displayTicker('BRK-B')).toBe('BRK-B');
  });
});

describe('pickSearch', () => {
  it('opens the highlighted suggestion', () => {
    expect(pickSearch('toyo', [toyota, hino], 1)).toEqual({ ticker: '7205.T', name: 'Hino Motors' });
  });

  it('opens the suggestion matching a typed ticker', () => {
    expect(pickSearch(' 7205 ', [toyota, hino], -1)).toEqual({ ticker: '7205.T', name: 'Hino Motors' });
  });

  it('opens the top suggestion for a company name', () => {
    expect(pickSearch('Toyota', [toyota, hino], -1)).toEqual({ ticker: '7203.T', name: 'Toyota Motor Corporation' });
  });

  it('falls back to the text when nothing matches, and to null when empty', () => {
    expect(pickSearch('unknownco', [], -1)).toEqual({ ticker: 'UNKNOWNCO', name: null });
    expect(pickSearch('   ', [toyota], 0)).toBeNull();
  });

  it('normalises a typed Tokyo code, full-width or with a letter, when there are no suggestions', () => {
    expect(pickSearch('７２０３', [], -1)).toEqual({ ticker: '7203.T', name: null });
    expect(pickSearch('285a', [], -1)).toEqual({ ticker: '285A.T', name: null });
  });

  it('matches a full-width code against the suggestions', () => {
    expect(pickSearch('７２０５', [toyota, hino], -1)).toEqual({ ticker: '7205.T', name: 'Hino Motors' });
  });
});
