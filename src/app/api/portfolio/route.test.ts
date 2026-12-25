// @vitest-environment node
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';
import { createPortfolioStore, type PortfolioStore } from '@/lib/db/portfolioStore';

const state = vi.hoisted(() => ({ store: null as PortfolioStore | null }));

vi.mock('@/lib/portfolio/storeFor', () => ({ portfolioStoreFor: async () => state.store }));
vi.mock('@/lib/db/instances', () => ({ getVerdictLog: async () => null }));
vi.mock('@/lib/services/quoteService', () => ({ fetchPrices: async () => ({}), USD_JPY: 'JPY=X' }));
vi.mock('@/lib/analysis/analyzeStock', () => ({ fetchIndexPrices: async () => ({}) }));
vi.mock('@/lib/portfolio/yearCloses', () => ({ closesOnce: () => async () => null }));

const positions = await import('./route');
const sales = await import('./sales/route');

const ORIGIN = 'http://localhost:3000';
const send = (path: string, method: string, body: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(`${ORIGIN}${path}`, {
    method,
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers },
  });
const buy = { ticker: '7203', account: 'nisa', buyPrice: 3000, shares: 100, boughtOn: '2026-12-01' };

let db: Db;
beforeAll(async () => {
  db = await openTestDb();
}, DB_HOOK_TIMEOUT);
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await resetTestDb(db);
  state.store = createPortfolioStore(db);
}, DB_HOOK_TIMEOUT);
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('portfolio API (CALCULATIONS §11)', () => {
  it('answers 404 on the live site, before reading anything', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const get = await positions.GET(new Request(`${ORIGIN}/api/portfolio`));
    expect(get.status).toBe(404);
    expect(await get.json()).toEqual({ code: 'not_found' });
    expect((await positions.POST(send('/api/portfolio', 'POST', buy))).status).toBe(404);
    expect((await sales.POST(send('/api/portfolio/sales', 'POST', {}))).status).toBe(404);
  });

  it('503 without a database', async () => {
    state.store = null;
    const res = await positions.GET(new Request(`${ORIGIN}/api/portfolio`));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: 'unavailable' });
  });

  it("refuses a change from another site's page, or not sent as JSON", async () => {
    const cross = await positions.POST(send('/api/portfolio', 'POST', buy, { origin: 'https://evil.example' }));
    expect([cross.status, await cross.json()]).toEqual([403, { code: 'cross_site' }]);
    const form = await positions.POST(send('/api/portfolio', 'POST', 'ticker=7203', { 'content-type': 'application/x-www-form-urlencoded' }));
    expect([form.status, await form.json()]).toEqual([415, { code: 'not_json' }]);
    expect(await state.store!.openPositions()).toEqual([]);
  });

  it('refuses a bad body: no shares, a day not on the calendar, a date to come, not JSON', async () => {
    const future = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    for (const body of [{ ...buy, shares: 0 }, { ...buy, boughtOn: '2026-02-31' }, { ...buy, boughtOn: future }, '{not json']) {
      const res = await positions.POST(send('/api/portfolio', 'POST', body));
      expect([res.status, await res.json()]).toEqual([400, { code: 'invalid' }]);
    }
  });

  it('adds a position, then lists it', async () => {
    const res = await positions.POST(send('/api/portfolio', 'POST', buy));
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: number };
    const view = (await (await positions.GET(new Request(`${ORIGIN}/api/portfolio`))).json()) as { positions: { id: number; ticker: string }[]; autoCheck: unknown };
    expect(view.positions).toEqual([expect.objectContaining({ id, ticker: '7203.T' })]);
    expect(view.autoCheck).toBeNull();
  });

  it('a refused sale sends its code and the numbers its message needs', async () => {
    const id = await state.store!.addPosition({ ...buy, account: 'nisa' });
    const sell = async (body: object) => {
      const res = await sales.POST(send('/api/portfolio/sales', 'POST', { positionId: id, price: 3100, ...body }));
      return [res.status, await res.json()];
    };
    expect(await sell({ soldOn: '2026-12-10', shares: 101 })).toEqual([400, { code: 'too_many_shares', params: { max: 100 } }]);
    expect(await sell({ soldOn: '2026-11-30', shares: 10 })).toEqual([400, { code: 'sold_before_bought' }]);
    expect(await sell({ soldOn: '2026-12-10', shares: 100 })).toEqual([200, { ok: true }]);
    expect(await sell({ soldOn: '2026-12-11', shares: 1 })).toEqual([400, { code: 'not_open' }]);
  });
});
