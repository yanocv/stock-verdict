// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createPortfolioStore } from './portfolioStore';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';
import { applySchema } from './schema';
import { DEFAULT_USER_RULES } from '@/lib/portfolio/dailyCheck';

const clock = () => {
  let t = Date.parse('2026-12-09T00:00:00Z');
  return () => new Date((t += 60_000));
};
const buy = { ticker: '7203', account: 'nisa' as const, buyPrice: 3000, shares: 200, boughtOn: '2026-12-09', verdict: 'BUY' as const };

describe('portfolio store (Postgres)', () => {
  let db: Db;
  const open = () => createPortfolioStore(db, clock());
  beforeAll(async () => {
    db = await openTestDb();
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
  }, DB_HOOK_TIMEOUT);

  it('adds a position with the ticker normalised and the peak at the buy price', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    expect(await s.position(id)).toMatchObject({
      ticker: '7203.T', account: 'nisa', buyPrice: 3000, sharesBought: 200, sharesHeld: 200, peakPrice: 3000, lastVerdict: 'BUY', status: 'open',
    });
    expect(await s.openPositions()).toHaveLength(1);
  });

  it('refuses bad input', async () => {
    const s = open();
    await expect(s.addPosition({ ...buy, shares: 0 })).rejects.toThrow();
    await expect(s.addPosition({ ...buy, shares: 1.5 })).rejects.toThrow();
    await expect(s.addPosition({ ...buy, buyPrice: 0 })).rejects.toThrow();
  });

  it('sales reduce the shares held and close the position at zero', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    await s.recordSale(id, { soldOn: '2026-12-10', shares: 50, price: 3500 });
    expect((await s.position(id))!.sharesHeld).toBe(150);
    await expect(s.recordSale(id, { soldOn: '2026-12-10', shares: 151, price: 3500 })).rejects.toThrow();
    await s.recordSale(id, { soldOn: '2026-12-11', shares: 150, price: 3600 });
    expect(await s.position(id)).toMatchObject({ sharesHeld: 0, status: 'closed', closedOn: '2026-12-11' });
    expect(await s.openPositions()).toHaveLength(0);
    await expect(s.recordSale(id, { soldOn: '2026-12-12', shares: 1, price: 3600 })).rejects.toThrow(/not open/);
  });

  it('rules default to the card exit plan until saved', async () => {
    const s = open();
    expect(await s.rules()).toEqual(DEFAULT_USER_RULES);
    const mine = { ...DEFAULT_USER_RULES, trailingStopPct: 0.08 };
    await s.saveRules(mine);
    expect(await s.rules()).toEqual(mine);
  });

  it('applyCheck saves peak, verdict and alerts; once-per-position alerts are kept once', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    const tp1 = { type: 'take-profit-1' as const, price: 4000, level: 4000, shares: 50 };
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [tp1] });
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [tp1] });
    expect(await s.position(id)).toMatchObject({ peakPrice: 4000, lastVerdict: 'WAIT' });
    expect(await s.firedTypes(id)).toEqual(new Set(['take-profit-1']));
    const vc = { type: 'verdict-change' as const, price: 4000, level: null, shares: null, fromVerdict: 'BUY' as const, toVerdict: 'WAIT' as const };
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] });
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] });
    const all = await s.alerts();
    expect(all.map((a) => a.type)).toEqual(['verdict-change', 'verdict-change', 'take-profit-1']);
    expect(all[2]).toMatchObject({ ticker: '7203.T', level: 4000, shares: 50, readAt: null });
    await s.markRead(all[0]!.id);
    expect(await s.alerts({ unreadOnly: true })).toHaveLength(2);
    await s.markAllRead();
    expect(await s.alerts({ unreadOnly: true })).toHaveLength(0);
  });

  it('cash: 0 until saved, refuses negatives, kept when rules are saved', async () => {
    const s = open();
    expect(await s.cashJpy()).toBe(0);
    await s.saveCash(1_500_000);
    expect(await s.cashJpy()).toBe(1_500_000);
    await s.saveRules({ ...DEFAULT_USER_RULES, maxStockPct: 0.25 });
    expect(await s.cashJpy()).toBe(1_500_000);
    expect((await s.rules()).maxStockPct).toBe(0.25);
    await expect(s.saveCash(-1)).rejects.toThrow();
  });

  it('sector comes from the stocks the verdict log has seen', async () => {
    const s = open();
    expect(await s.sectorOf('7203.T')).toBeNull();
  });

  it('upgrades a database made before the risk columns existed', async () => {
    const old = await openTestDb(false);
    await old.exec(`CREATE TABLE user_rules (id INTEGER PRIMARY KEY CHECK (id = 1), stop_loss_pct DOUBLE PRECISION NOT NULL,
      trailing_stop_pct DOUBLE PRECISION NOT NULL, take_profit_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO user_rules VALUES (1, 0.12, 0.08, '{"firstShare":0.25,"secondStepAbove":0.1,"secondShareOfRest":0.5}', 'x');`);
    await applySchema(old);
    const s = createPortfolioStore(old);
    expect(await s.rules()).toMatchObject({ stopLossPct: 0.12, trailingStopPct: 0.08, riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 });
    expect(await s.cashJpy()).toBe(0);
    await old.close();
  }, DB_HOOK_TIMEOUT);
});
