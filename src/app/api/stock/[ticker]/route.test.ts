// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import type * as NextServer from 'next/server';
import type * as SavedData from '@/lib/demo/savedData';
import type * as Narrative from '@/lib/narrative/getNarrative';
import { LiveTimeoutError } from '@/lib/demo/savedData';

const mocks = vi.hoisted(() => ({
  fetchStockInputs: vi.fn(),
  analyzeStock: vi.fn(),
  logVerdict: vi.fn(),
  readSavedStock: vi.fn(),
  getNarrative: vi.fn(),
  after: vi.fn(),
}));

vi.mock('next/server', async (original) => ({ ...(await original<typeof NextServer>()), after: mocks.after }));
vi.mock('@/lib/services/macroService', () => ({ fetchMacroData: async () => ({}) }));
vi.mock('@/lib/services/claudeService', () => ({ generateAINarrative: vi.fn() }));
vi.mock('@/lib/db/instances', () => ({ getResearchStore: async () => null }));
vi.mock('@/lib/analysis/analyzeStock', () => ({
  fetchStockInputs: mocks.fetchStockInputs,
  analyzeStock: mocks.analyzeStock,
  logVerdict: mocks.logVerdict,
  marketInputs: () => ({}),
  fetchIndexPrices: async () => ({}),
}));
vi.mock('@/lib/demo/savedData', async (original) => ({
  ...(await original<typeof SavedData>()),
  readSavedStock: mocks.readSavedStock,
}));
vi.mock('@/lib/narrative/getNarrative', async (original) => ({
  ...(await original<typeof Narrative>()),
  getNarrative: mocks.getNarrative,
}));

const { GET } = await import('./route');

let ip = 0;
/** Each call from its own address unless one is given, so the rate limit stays out of the way */
const check = (ticker: string, { lang, from }: { lang?: string; from?: string } = {}) =>
  GET(
    new NextRequest(`http://localhost:3000/api/stock/${encodeURIComponent(ticker)}${lang ? `?lang=${lang}` : ''}`, {
      headers: { 'x-real-ip': from ?? `203.0.113.${++ip % 250}` },
    }),
    { params: Promise.resolve({ ticker }) }
  );

const analysis = (status: 'done' | 'pending' = 'done') => ({
  overview: { ticker: '7203.T' }, financials: {}, verdict: { recommendation: 'WAIT', scores: { overall: 6 } }, news: [], macroData: {},
  decisionPrice: { date: '2026-12-25', price: 3000 }, research: { status },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchStockInputs.mockResolvedValue({});
  mocks.analyzeStock.mockResolvedValue(analysis());
  mocks.readSavedStock.mockResolvedValue(null);
  mocks.getNarrative.mockResolvedValue({ text: 'Summary', status: 'fresh' });
});

describe('GET /api/stock/[ticker] (CALCULATIONS §1.2–1.4)', () => {
  it('refuses what is not a ticker before any outside call', async () => {
    const res = await check('<script>');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: 'not_found' });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(mocks.fetchStockInputs).not.toHaveBeenCalled();
  });

  it('a complete live answer may be cached by the CDN; the verdict is logged after the response', async () => {
    const res = await check('7203', { lang: 'ja' });
    expect(res.status).toBe(200);
    expect(mocks.fetchStockInputs).toHaveBeenCalledWith('7203.T');
    expect(await res.json()).toMatchObject({ aiNarrative: 'Summary', aiNarrativeFailed: false, research: { status: 'done' } });
    expect(res.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=300, stale-while-revalidate=600');
    expect(mocks.getNarrative.mock.calls[0]![0]).toMatchObject({ locale: 'ja' });
    expect(mocks.after).toHaveBeenCalled();
  });

  it('is not cached while research is still running or the summary failed', async () => {
    mocks.analyzeStock.mockResolvedValue(analysis('pending'));
    expect((await check('7203.T')).headers.get('cache-control')).toBe('no-store');
    mocks.analyzeStock.mockResolvedValue(analysis());
    mocks.getNarrative.mockResolvedValue({ text: null, status: 'budget' });
    const res = await check('7203.T');
    expect(await res.json()).toMatchObject({ aiNarrative: null, aiNarrativeFailed: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('falls back to the saved analysis when Yahoo fails, marked with its date and never cached', async () => {
    mocks.fetchStockInputs.mockRejectedValue(new Error('Yahoo 502'));
    mocks.readSavedStock.mockResolvedValue({ savedAt: '2026-12-24T07:00:00Z', analysis: analysis() });
    const res = await check('7203.T');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ savedAsOf: '2026-12-24T07:00:00Z', aiNarrative: 'Summary' });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(mocks.analyzeStock).not.toHaveBeenCalled();
  });

  it('without saved data: not found, timeout or live down, as a code only', async () => {
    const codeFor = async (err: Error) => {
      mocks.fetchStockInputs.mockRejectedValueOnce(err);
      const res = await check('ZZZZ');
      return [res.status, await res.json()];
    };
    expect(await codeFor(new Error('Quote not found for symbol: ZZZZ'))).toEqual([404, { code: 'not_found' }]);
    expect(await codeFor(new LiveTimeoutError(10_000))).toEqual([504, { code: 'timeout' }]);
    expect(await codeFor(new Error('socket hang up'))).toEqual([503, { code: 'live_down' }]);
  });

  it('an error on our side is a 500 with no message', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.analyzeStock.mockRejectedValue(new Error('secret internal detail'));
    const res = await check('7203.T');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'server' });
    quiet.mockRestore();
  });

  it('at most 30 checks a minute per visitor address', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      statuses.push((await check('7203.T', { from: '198.51.100.30' })).status);
    }
    expect(statuses.slice(0, 30).every((s) => s === 200)).toBe(true);
    const res = await check('7203.T', { from: '198.51.100.30' });
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ code: 'busy' });
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await check('7203.T', { from: '198.51.100.31' })).status).toBe(200);
  });
});
