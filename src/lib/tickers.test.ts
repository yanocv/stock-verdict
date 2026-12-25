import { describe, expect, it } from 'vitest';
import { isTickerShape, isTokyoTicker, normalizeTicker } from './tickers';

describe('normalizeTicker', () => {
  it('adds .T to a four-digit Tokyo code', () => {
    expect(normalizeTicker('7203')).toBe('7203.T');
    expect(normalizeTicker(' 7203 ')).toBe('7203.T');
  });

  it('adds .T to Tokyo codes with a letter (since 2024)', () => {
    expect(normalizeTicker('285A')).toBe('285A.T');
    expect(normalizeTicker('130a')).toBe('130A.T');
  });

  it('reads full-width digits and letters as a Japanese keyboard types them', () => {
    expect(normalizeTicker('７２０３')).toBe('7203.T');
    expect(normalizeTicker('７２０３．Ｔ')).toBe('7203.T');
    expect(normalizeTicker('２８５Ａ')).toBe('285A.T');
    expect(normalizeTicker('　ａａｐｌ　')).toBe('AAPL');
  });

  it('upper-cases other symbols and leaves a suffix alone', () => {
    expect(normalizeTicker('aapl')).toBe('AAPL');
    expect(normalizeTicker('7203.t')).toBe('7203.T');
    expect(normalizeTicker('brk-b')).toBe('BRK-B');
    expect(normalizeTicker('^n225')).toBe('^N225');
  });

  it('does not take a five-character code or a US ticker for a Tokyo one', () => {
    expect(normalizeTicker('72030')).toBe('72030');
    expect(normalizeTicker('A285')).toBe('A285');
    expect(normalizeTicker('MSFT')).toBe('MSFT');
  });
});

describe('isTickerShape', () => {
  it('accepts Yahoo symbols', () => {
    for (const t of ['AAPL', 'BRK-B', '7203.T', '285A.T', '^N225', 'USDJPY=X', 'T']) {
      expect(isTickerShape(t)).toBe(true);
    }
  });

  it('rejects paths, spaces, other scripts and long input', () => {
    for (const t of ['', '../../PACKAGE.JSON', '..', 'A/B', 'TOYOTA MOTOR', 'トヨタ', '7203.T\r\nX', 'A'.repeat(21), '.T', '-A']) {
      expect(isTickerShape(t)).toBe(false);
    }
  });

  it('accepts exactly 20 characters', () => {
    expect(isTickerShape('A'.repeat(20))).toBe(true);
  });
});

describe('isTokyoTicker', () => {
  it('knows Tokyo listings with and without the suffix', () => {
    expect(isTokyoTicker('7203.T')).toBe(true);
    expect(isTokyoTicker('285A.T')).toBe(true);
    expect(isTokyoTicker('7203')).toBe(true);
    expect(isTokyoTicker('285a')).toBe(true);
    expect(isTokyoTicker('AAPL')).toBe(false);
    expect(isTokyoTicker('72030')).toBe(false);
  });
});
