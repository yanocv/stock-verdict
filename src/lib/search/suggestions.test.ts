import { describe, it, expect } from 'vitest';
import { NIKKEI_UNIVERSE, type NikkeiTicker } from '@/lib/screener/nikkeiUniverse';
import { JAPANESE_NAMES } from './japaneseNames';
import { hasJapaneseScript, MAX_SUGGESTIONS, nikkeiMatches, rankSuggestions, TOKYO_EXCHANGE, type SearchSuggestion } from './suggestions';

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

describe('Japanese names and readings (EDINET company list, japaneseNames.ts)', () => {
  it('has a name and a reading for every Nikkei 225 company, without 株式会社 or カブシキガイシャ', () => {
    expect(Object.keys(JAPANESE_NAMES).sort()).toEqual(NIKKEI_UNIVERSE.map((c) => c.ticker).sort());
    for (const { name, reading } of Object.values(JAPANESE_NAMES)) {
      expect(name).toBe(name.normalize('NFKC').trim());
      expect(name).not.toMatch(/株式会社/);
      expect(reading).toMatch(/^[\u30a1-\u30fa\u30fc ]+$/);
      expect(reading).not.toMatch(/カブシキ[ガカ]イシ[ャヤ]/);
    }
  });

  it('finds a company by its Japanese name in katakana, hiragana or half-width kana, and shows that name', () => {
    // 豊田通商 too: its reading is トヨタツウショウ
    expect(nikkeiMatches('トヨタ')).toEqual([
      { ticker: '7203.T', name: 'トヨタ自動車', exchange: TOKYO_EXCHANGE, type: 'EQUITY' },
      { ticker: '8015.T', name: '豊田通商', exchange: TOKYO_EXCHANGE, type: 'EQUITY' },
    ]);
    expect(tickers(nikkeiMatches('とよた'))).toEqual(['7203.T', '8015.T']);
    expect(nikkeiMatches('ｿﾆｰ').map((s) => s.name)).toEqual(['ソニーグループ']);
  });

  it('finds a kanji name by its reading, as the company gives it (日本電気 is にっぽん, 日本航空 にほん)', () => {
    expect(nikkeiMatches('ほんだ').map((s) => s.name)).toEqual(['本田技研工業']);
    expect(tickers(nikkeiMatches('みつびし'))).toEqual(tickers(nikkeiMatches('三菱')));
    expect(nikkeiMatches('にっさん').map((s) => s.name)).toEqual(['日産化学', '日産自動車']);
    expect(nikkeiMatches('にほん').map((s) => s.name)).toEqual(['日本たばこ産業', '日本航空', '日本製鋼所']);
    expect(tickers(nikkeiMatches('にっぽん'))).toContain('6701.T');
  });

  it('counts small and full-size kana, and ー, as the same, since readings write them either way', () => {
    expect(tickers(nikkeiMatches('きゃのん'))).toEqual(['7751.T']); // キヤノン
    expect(tickers(nikkeiMatches('みつびしゆーえふじぇい'))).toEqual(['8306.T']); // ミツビシユーエフジエイフイナンシヤルグループ
    expect(tickers(nikkeiMatches('そに'))).toEqual(['6758.T']);
  });

  it('puts names that start with the text first, then names that hold it (two characters or more, with kanji)', () => {
    expect(tickers(nikkeiMatches('三菱'))).toEqual(['8306.T', '4188.T', '5711.T', '7211.T', '7011.T', '8058.T', '8802.T', '6503.T']);
    expect(nikkeiMatches('重工').map((s) => s.name)).toEqual(['三菱重工業', '川崎重工業']);
    expect(tickers(nikkeiMatches('自動車'))).toEqual(['7202.T', '7203.T', '7211.T', '7201.T']);
    // One character: names that start with it only (電通グループ, not 東京電力 or 三菱電機)
    expect(tickers(nikkeiMatches('電'))).toEqual(['4324.T']);
    // Kana alone: only from the start, not グル in every …グループ
    expect(nikkeiMatches('ぐる')).toEqual([]);
  });

  it('reads the name as people type it: without ・ or &, full-width letters, repeat marks, the common kanji', () => {
    expect(tickers(nikkeiMatches('三菱UFJフィナンシャルグループ'))).toEqual(['8306.T']);
    expect(tickers(nikkeiMatches('三菱ＵＦＪ'))).toEqual(['8306.T']);
    expect(tickers(nikkeiMatches('セブン&アイ'))).toEqual(['3382.T']);
    expect(tickers(nikkeiMatches('いすず'))).toEqual(['7202.T']);
    expect(nikkeiMatches('高島屋').map((s) => s.name)).toEqual(['髙島屋']);
  });

  it('counts a Latin start of a Japanese name too, shown in English ("line" → LINEヤフー, LY Corporation)', () => {
    expect(nikkeiMatches('line')[0]).toMatchObject({ ticker: '4689.T', name: 'LY Corporation' });
  });

  it('tells Japanese text from other text', () => {
    expect(['トヨタ', 'とよた', '三菱', 'ｿﾆｰ', 'セブン&アイ'].map(hasJapaneseScript)).toEqual([true, true, true, true, true]);
    expect(['toyota', '7203', 'Nestlé', 'MS&AD', 'ＡＢＣ'].map(hasJapaneseScript)).toEqual([false, false, false, false, false]);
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
