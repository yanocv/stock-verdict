// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type * as SavedData from '@/lib/demo/savedData';
import { resetLiveScan } from '@/lib/screener/liveScan';

const mocks = vi.hoisted(() => ({
  fetchStockInputs: vi.fn(),
  analyzeStock: vi.fn(),
  logVerdict: vi.fn(),
  readSavedScan: vi.fn(),
}));

vi.mock('@/lib/services/macroService', () => ({ fetchMacroData: async () => ({}) }));
vi.mock('@/lib/screener/nikkeiUniverse', () => ({
  NIKKEI_UNIVERSE: [
    { ticker: '7203.T', name: 'Toyota', sector: 'Automobiles' },
    { ticker: '6758.T', name: 'Sony', sector: 'Electric Appliances' },
  ],
}));
vi.mock('@/lib/analysis/analyzeStock', () => ({
  fetchStockInputs: mocks.fetchStockInputs,
  analyzeStock: mocks.analyzeStock,
  logVerdict: mocks.logVerdict,
  marketInputs: () => ({}),
  fetchIndexPrices: async () => ({}),
}));
vi.mock('@/lib/screener/screenerRow', () => ({
  screenerRow: (ticker: string, name: string, sector: string) => ({ ticker, name, sector, recommendation: 'WAIT', score: 6 }),
  failedRow: (m: { ticker: string; name: string; sector: string }) => ({ ...m, recommendation: 'AVOID', score: 0, error: true }),
}));
vi.mock('@/lib/snapshot/verdictSnapshot', () => ({ fieldPresence: () => ({ price: true }) }));
vi.mock('@/lib/demo/savedData', async (original) => ({
  ...(await original<typeof SavedData>()),
  readSavedScan: mocks.readSavedScan,
}));

const { GET } = await import('./route');

const scan = (from: string) => GET(new NextRequest('http://localhost:3000/api/screener', { headers: { 'x-real-ip': from } }));
/** The server-sent events of a finished stream */
const events = async (res: Response) =>
  (await res.text())
    .split('\n\n')
    .filter((chunk) => chunk.startsWith('data: '))
    .map((chunk) => JSON.parse(chunk.slice(6)) as Record<string, unknown>);

beforeEach(() => {
  vi.clearAllMocks();
  resetLiveScan();
  mocks.fetchStockInputs.mockResolvedValue({});
  mocks.analyzeStock.mockResolvedValue({});
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/screener (CALCULATIONS §1.2, §1.4)', () => {
  it('SCREENER_SOURCE=saved: the saved scan, its date first, and no Yahoo call', async () => {
    vi.stubEnv('SCREENER_SOURCE', 'saved');
    mocks.readSavedScan.mockResolvedValue({ takenAt: '2026-12-24T07:00:00Z', results: [{ ticker: '7203.T' }, { ticker: '6758.T' }] });
    const res = await scan('198.51.100.40');
    expect(res.headers.get('content-type')).toBe('text/event-stream');
    expect(await events(res)).toEqual([
      { savedAsOf: '2026-12-24T07:00:00Z', total: 2 },
      { ticker: '7203.T', processed: 1, total: 2 },
      { ticker: '6758.T', processed: 2, total: 2 },
      { done: true, total: 2 },
    ]);
    expect(mocks.fetchStockInputs).not.toHaveBeenCalled();
  });

  it('SCREENER_SOURCE=saved with nothing saved: says so', async () => {
    vi.stubEnv('SCREENER_SOURCE', 'saved');
    mocks.readSavedScan.mockResolvedValue(null);
    expect(await events(await scan('198.51.100.41'))).toEqual([{ done: true, total: 0, fatalError: 'no_saved_scan' }]);
  });

  it('a live scan is shared: a second visitor gets the same rows without a second scan', async () => {
    const first = await events(await scan('198.51.100.42'));
    expect(first[0]).toMatchObject({ total: 2 });
    expect(first.slice(1, 3)).toEqual([
      { ticker: '7203.T', name: 'Toyota', sector: 'Automobiles', recommendation: 'WAIT', score: 6, fields: { price: true }, processed: 1, total: 2 },
      { ticker: '6758.T', name: 'Sony', sector: 'Electric Appliances', recommendation: 'WAIT', score: 6, fields: { price: true }, processed: 2, total: 2 },
    ]);
    expect(first[3]).toEqual({ done: true, total: 2 });
    expect(mocks.logVerdict).toHaveBeenCalledTimes(2);

    const second = await events(await scan('198.51.100.43'));
    expect(second).toEqual(first);
    expect(mocks.analyzeStock).toHaveBeenCalledTimes(2);
  });

  it('a stock that fails twice is listed as failed; the scan goes on', async () => {
    mocks.fetchStockInputs.mockImplementation(async (t: string) => {
      if (t === '7203.T') {throw new Error('Yahoo 429');}
      return {};
    });
    const rows = (await events(await scan('198.51.100.44'))).filter((e) => 'ticker' in e);
    expect(rows.map((r) => [r.ticker, r.recommendation])).toEqual([['7203.T', 'AVOID'], ['6758.T', 'WAIT']]);
    expect(mocks.fetchStockInputs.mock.calls.filter(([t]) => t === '7203.T')).toHaveLength(2);
  }, 10_000);

  it('at most 3 new scans an hour per visitor address', async () => {
    for (let i = 0; i < 3; i++) {
      resetLiveScan();
      expect((await scan('198.51.100.45')).status).toBe(200);
    }
    resetLiveScan();
    const res = await scan('198.51.100.45');
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ code: 'busy' });
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});
