import { describe, it, expect } from 'vitest';
import { japaneseNameOf } from '@/lib/search/japaneseNames';
import { companyName } from './companyName';

describe('companyName', () => {
  it('shows a Nikkei 225 company by its Japanese name on a page in Japanese', () => {
    expect(companyName('7203.T', 'Toyota Motor Corporation', 'ja')).toBe('トヨタ自動車');
    expect(companyName('8306.T', 'Mitsubishi UFJ Financial Group, Inc.', 'ja')).toBe('三菱UFJフィナンシャル・グループ');
    expect(companyName('6762.T', 'TDK Corporation', 'ja')).toBe('TDK');
  });

  it('keeps the name it came with in English and Portuguese', () => {
    expect(companyName('7203.T', 'Toyota Motor Corporation', 'en')).toBe('Toyota Motor Corporation');
    expect(companyName('7203.T', 'Toyota Motor Corporation', 'pt')).toBe('Toyota Motor Corporation');
  });

  it('keeps the name for a US stock or a Tokyo stock outside the Nikkei 225', () => {
    expect(companyName('AAPL', 'Apple Inc.', 'ja')).toBe('Apple Inc.');
    expect(companyName('9999.T', 'Not Listed', 'ja')).toBe('Not Listed');
  });
});

describe('japaneseNameOf', () => {
  it('finds a company by its ticker, in any case', () => {
    expect(japaneseNameOf('7203.T')).toEqual({ name: 'トヨタ自動車', reading: 'トヨタジドウシャ' });
    expect(japaneseNameOf(' 7203.t ')?.name).toBe('トヨタ自動車');
  });

  it('is null for any other ticker, and for names an object has of its own (constructor)', () => {
    expect(japaneseNameOf('7203')).toBeNull();
    expect(japaneseNameOf('AAPL')).toBeNull();
    for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      expect(japaneseNameOf(key)).toBeNull();
    }
  });
});
