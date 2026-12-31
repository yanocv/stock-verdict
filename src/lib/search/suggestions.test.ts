import { describe, it, expect } from 'vitest';
import type { NikkeiTicker } from '@/lib/screener/nikkeiUniverse';
import { MAX_SUGGESTIONS, nikkeiMatches, rankSuggestions, TOKYO_EXCHANGE, type SearchSuggestion } from './suggestions';

const row = (ticker: string, name: string, exchange: string): SearchSuggestion => ({ ticker, name, exchange, type: 'EQUITY' });
const tickers = (list: SearchSuggestion[]) => list.map((s) => s.ticker);

// Yahoo's answers on 2026-12-31 (it gives five at most, US listings first)
const YAHOO_ENE = [row('BE', 'Bloom Energy Corporation', 'NYSE'), row('TE', 'T1 Energy Inc.', 'NYSE'), row('ET', 'Energy Transfer LP', 'NYSE'), row('UUUU', 'Energy Fuels Inc', 'NYSE MKT'), row('DFLI', 'Dragonfly Energy Holdings Corp.', 'NASDAQ')];
const YAHOO_TOYOTA = [row('TM', 'Toyota Motor Corporation', 'NYSE'), row('7203.T', 'Toyota Motor Corporation', TOKYO_EXCHANGE), row('TOYOF', 'Toyota Motor Corporation', 'OTC Markets'), row('8015.T', 'Toyota Tsusho Corporation', TOKYO_EXCHANGE), row('TYHOY', 'Toyota Tsusho Corp.', 'OTC Markets')];
const YAHOO_SONY = [row('SONY', 'Sony Group Corporation', 'NYSE'), row('6758.T', 'Sony Group Corporation', TOKYO_EXCHANGE), row('SFGYY', 'Sony Financial Group Inc.', 'OTC Markets'), row('8729.T', 'Sony Financial Group Inc.', TOKYO_EXCHANGE), row('SON.F', 'Sony Group Corporation', 'Frankfurt')];

const company = (ticker: string, name: string): NikkeiTicker => ({ ticker, name, sector: 'Industrials', nikkeiSector: 'Machinery' });
const SMALL = [company('7272.T', 'Yamaha Motor'), company('7203.T', 'Toyota Motor'), company('7201.T', 'Nissan Motor'), company('8015.T', 'Toyota Tsusho'), company('6301.T', 'Motorworks')];

describe('nikkeiMatches', () => {
  it('finds ENEOS for "ene", which Yahoo misses', () => {
    expect(nikkeiMatches('ene')[0]).toEqual({ ticker: '5020.T', name: 'ENEOS Holdings', exchange: TOKYO_EXCHANGE, type: 'EQUITY' });
  });

  it('puts a ticker typed in full first, then names that start with the text, then codes, then later words', () => {
    expect(tickers(nikkeiMatches('7203', SMALL))).toEqual(['7203.T']);
    expect(tickers(nikkeiMatches('7203.t', SMALL))).toEqual(['7203.T']);
    expect(tickers(nikkeiMatches('72', SMALL))).toEqual(['7201.T', '7203.T', '7272.T']);
    expect(tickers(nikkeiMatches('motor', SMALL))).toEqual(['6301.T', '7201.T', '7203.T', '7272.T']);
    expect(tickers(nikkeiMatches('Toyota', SMALL))).toEqual(['7203.T', '8015.T']);
  });

  it('ignores case, spaces and punctuation, full-width letters too', () => {
    expect(tickers(nikkeiMatches('shinetsu'))).toEqual(['4063.T']);
    expect(tickers(nikkeiMatches('Shin-Etsu'))).toEqual(['4063.T']);
    expect(tickers(nikkeiMatches('osk'))).toEqual(['9104.T']);
    expect(tickers(nikkeiMatches('MS&AD'))).toEqual(['8725.T']);
    expect(tickers(nikkeiMatches('ＴＯＹＯＴＡ ｍｏ', SMALL))).toEqual(['7203.T']);
  });

  it('finds nothing for text that fits no company, or only punctuation', () => {
    expect(nikkeiMatches('xyzq')).toEqual([]);
    expect(nikkeiMatches('&')).toEqual([]);
  });
});

describe('rankSuggestions', () => {
  it('lists Japanese companies before Yahoo\'s US ones ("ene" → ENEOS first)', () => {
    expect(tickers(rankSuggestions('ene', YAHOO_ENE))).toEqual(['5020.T', 'BE', 'TE', 'ET', 'UUUU', 'DFLI']);
  });

  it('lists each ticker once, with the name from our list, Tokyo before the US and OTC listings', () => {
    const list = rankSuggestions('toyota', YAHOO_TOYOTA);
    expect(tickers(list)).toEqual(['7203.T', '8015.T', 'TM', 'TOYOF', 'TYHOY']);
    expect(list[0]?.name).toBe('Toyota Motor');
  });

  it('puts Yahoo\'s other Tokyo listings after the Nikkei 225 and before the rest', () => {
    expect(tickers(rankSuggestions('sony', YAHOO_SONY.filter((s) => s.ticker !== 'SONY')))).toEqual(['6758.T', '8729.T', 'SFGYY', 'SON.F']);
  });

  it('keeps a ticker typed in full first, whatever its market (SONY is the New York listing)', () => {
    expect(tickers(rankSuggestions('sony', YAHOO_SONY))).toEqual(['SONY', '6758.T', '8729.T', 'SFGYY', 'SON.F']);
    // KO, then Kobe Steel, Komatsu, Konami, Konica Minolta, Idemitsu Kosan (a later word), then Kodak
    const ko = rankSuggestions('ko', [row('KO', 'The Coca-Cola Company', 'NYSE'), row('KODK', 'Eastman Kodak Company', 'NYSE')]);
    expect(tickers(ko)).toEqual(['KO', '5406.T', '6301.T', '9766.T', '4902.T', '5019.T', 'KODK']);
  });

  it('shows 7 rows at most, and only our list when Yahoo gave none', () => {
    expect(rankSuggestions('m', []).length).toBe(MAX_SUGGESTIONS);
    expect(tickers(rankSuggestions('toyota', []))).toEqual(['7203.T', '8015.T']);
    expect(rankSuggestions('xyzq', [])).toEqual([]);
  });
});
