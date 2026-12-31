// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { SearchSuggestion } from '@/lib/search/suggestions';

const mocks = vi.hoisted(() => ({ search: vi.fn() }));

vi.mock('yahoo-finance2', () => ({
  default: class {
    search = mocks.search;
  },
}));

const { GET } = await import('./route');

const ask = async (q: string, from = '203.0.113.1') => {
  const res = await GET(new NextRequest(`http://localhost:3000/api/search?q=${encodeURIComponent(q)}`, { headers: { 'x-real-ip': from } }));
  return ((await res.json()) as SearchSuggestion[]).map((s) => s.ticker);
};

const quote = (symbol: string, quoteType = 'EQUITY') => ({ symbol, longname: `${symbol} Inc.`, exchDisp: 'NYSE', quoteType });

beforeEach(() => {
  mocks.search.mockReset();
});

describe('GET /api/search', () => {
  it('lists the Nikkei 225 matches before Yahoo\'s, without currencies and futures', async () => {
    mocks.search.mockResolvedValue({ quotes: [quote('BE'), quote('KRW=F', 'FUTURE'), quote('JPY=X', 'CURRENCY'), quote('TE')] });
    expect(await ask('ene')).toEqual(['5020.T', 'BE', 'TE']);
    expect(mocks.search).toHaveBeenCalledWith('ene', { quotesCount: 8, newsCount: 0 });
  });

  it('normalises the text first: full-width letters and spaces', async () => {
    mocks.search.mockResolvedValue({ quotes: [] });
    expect(await ask('  ＥＮＥ ')).toEqual(['5020.T']);
    expect(mocks.search).toHaveBeenCalledWith('ENE', expect.anything());
  });

  it('answers with the Nikkei 225 matches when Yahoo fails', async () => {
    mocks.search.mockRejectedValue(new Error('Yahoo down'));
    expect(await ask('toyota')).toEqual(['7203.T', '8015.T']);
  });

  it('answers Japanese text from the Japanese names, without asking Yahoo (it refuses such text) or counting it toward the limit', async () => {
    mocks.search.mockResolvedValue({ quotes: [quote('TM')] });
    const res = await GET(new NextRequest(`http://localhost:3000/api/search?q=${encodeURIComponent('トヨタ')}`, { headers: { 'x-real-ip': '203.0.113.70' } }));
    expect(await res.json()).toEqual([
      { ticker: '7203.T', name: 'トヨタ自動車', exchange: 'Tokyo Stock Exchange', type: 'EQUITY' },
      { ticker: '8015.T', name: '豊田通商', exchange: 'Tokyo Stock Exchange', type: 'EQUITY' },
    ]);
    for (let i = 0; i < 60; i++) {
      await ask('三菱', '203.0.113.70');
    }
    expect(mocks.search).not.toHaveBeenCalled();
    expect(await ask('toyota', '203.0.113.70')).toEqual(['7203.T', '8015.T', 'TM']);
  });

  it('gives nothing for an empty search and asks Yahoo nothing', async () => {
    expect(await ask('   ')).toEqual([]);
    expect(mocks.search).not.toHaveBeenCalled();
  });

  it('after 60 searches a minute from one address, answers from the Nikkei 225 only, without asking Yahoo', async () => {
    mocks.search.mockResolvedValue({ quotes: [quote('TM')] });
    for (let i = 0; i < 60; i++) {
      await ask('toyota', '203.0.113.60');
    }
    mocks.search.mockClear();
    expect(await ask('toyota', '203.0.113.60')).toEqual(['7203.T', '8015.T']);
    expect(mocks.search).not.toHaveBeenCalled();
    expect(await ask('toyota', '203.0.113.61')).toEqual(['7203.T', '8015.T', 'TM']);
  });
});
