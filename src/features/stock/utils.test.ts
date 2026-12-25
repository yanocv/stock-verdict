import { describe, expect, it } from 'vitest';
import type { SearchSuggestion } from '@/app/api/search/route';
import { defaultPickIdx, displayTicker, invalidSearchChar, pickSearch, stockErrorKind } from './utils';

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

describe('stockErrorKind', () => {
  it("uses the route's code first", () => {
    expect(stockErrorKind(404, 'not_found')).toBe('notFound');
    expect(stockErrorKind(504, 'timeout')).toBe('timeout');
    expect(stockErrorKind(503, 'live_down')).toBe('liveDown');
    expect(stockErrorKind(500, 'server')).toBe('server');
    expect(stockErrorKind(429, 'busy')).toBe('busy');
  });

  it('falls back to the status without a code', () => {
    expect(stockErrorKind(429, undefined)).toBe('busy');
    expect(stockErrorKind(504, undefined)).toBe('timeout');
    expect(stockErrorKind(503, null)).toBe('liveDown');
  });

  it('never calls a codeless 404 (an HTML page) "stock not found"', () => {
    expect(stockErrorKind(404, undefined)).toBe('server');
    expect(stockErrorKind(500, 'something else')).toBe('server');
  });
});
