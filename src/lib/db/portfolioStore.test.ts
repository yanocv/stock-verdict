// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { claimLocalWorkspace, createPortfolioStore } from './portfolioStore';
import type { Db } from './client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from './testDb';
import { applySchema } from './schema';
import { DEFAULT_USER_RULES } from '@/lib/portfolio/dailyCheck';
import { PortfolioError } from '@/lib/portfolio/errors';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { createVerdictLog } from './verdictLog';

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

  it('refuses bad input with the code the page shows (CALCULATIONS §11)', async () => {
    const s = open();
    for (const bad of [{ ...buy, shares: 0 }, { ...buy, shares: 1.5 }, { ...buy, buyPrice: 0 }, { ...buy, buyPrice: Number.NaN }]) {
      const err = await s.addPosition(bad).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(PortfolioError);
      expect(err).toMatchObject({ code: 'invalid' });
    }
    await expect(s.saveCash(Number.POSITIVE_INFINITY)).rejects.toMatchObject({ code: 'invalid' });
  });

  it('sales reduce the shares held and close the position at zero', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    await s.recordSale(id, { soldOn: '2026-12-10', shares: 50, price: 3500 });
    expect((await s.position(id))!.sharesHeld).toBe(150);
    await expect(s.recordSale(id, { soldOn: '2026-12-10', shares: 151, price: 3500 })).rejects.toMatchObject({
      code: 'too_many_shares', params: { max: 150 },
    });
    await s.recordSale(id, { soldOn: '2026-12-11', shares: 150, price: 3600 });
    expect(await s.position(id)).toMatchObject({ sharesHeld: 0, status: 'closed', closedOn: '2026-12-11' });
    expect(await s.openPositions()).toHaveLength(0);
    await expect(s.recordSale(id, { soldOn: '2026-12-12', shares: 1, price: 3600 })).rejects.toMatchObject({ code: 'not_open' });
  });

  it('refuses a sale dated before the buy; the buy day itself is fine', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    await expect(s.recordSale(id, { soldOn: '2026-12-08', shares: 50, price: 3500 })).rejects.toMatchObject({ code: 'sold_before_bought' });
    expect((await s.position(id))!.sharesHeld).toBe(200);
    await s.recordSale(id, { soldOn: '2026-12-09', shares: 50, price: 3500 });
    expect((await s.position(id))!.sharesHeld).toBe(150);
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

  it('a verdict change is kept once per logged verdict, however many checks write it', async () => {
    const s = open();
    const id = await s.addPosition(buy);
    const verdictId = await saveVerdict(db);
    const vc = { type: 'verdict-change' as const, price: 4000, level: null, shares: null, fromVerdict: 'BUY' as const, toVerdict: 'WAIT' as const };
    await Promise.all([
      s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] }, verdictId),
      s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] }, verdictId),
    ]);
    expect((await s.alerts()).filter((a) => a.type === 'verdict-change')).toHaveLength(1);
  });

  describe('claiming the automatic check (CALCULATIONS §11)', () => {
    const due = () => true;

    it('a claim is a row the run fills in; nothing is claimed when the check is not due', async () => {
      const s = open();
      const seen: (string | null)[] = [];
      const claim = await s.claimCheck('auto', (last) => {
        seen.push(last);
        return true;
      });
      expect(claim).not.toBeNull();
      expect(seen).toEqual([null]);
      expect(await s.lastCheck()).toMatchObject({ trigger: 'auto', positionsChecked: 0, alerts: 0, noPrice: [] });
      await s.recordCheck({ trigger: 'auto', positionsChecked: 3, alerts: 1, noPrice: ['AAPL'] }, claim);
      expect(await db.query('SELECT positions_checked FROM daily_checks')).toEqual([{ positions_checked: 3 }]);
      expect(await s.lastCheck()).toMatchObject({ trigger: 'auto', positionsChecked: 3, alerts: 1, noPrice: ['AAPL'] });

      const later: (string | null)[] = [];
      expect(await s.claimCheck('auto', (last) => {
        later.push(last);
        return false;
      })).toBeNull();
      expect(later).toEqual([(await s.lastCheck())!.checkedAt]);
      expect(await db.query('SELECT id FROM daily_checks')).toHaveLength(1);
    });

    it('two claims at once: one wins, the other sees its claim', async () => {
      const s = open();
      const notChecked = (last: string | null) => last === null;
      const claims = await Promise.all([s.claimCheck('auto', notChecked), s.claimCheck('auto', notChecked), s.claimCheck('auto', notChecked)]);
      expect(claims.filter((c) => c !== null)).toHaveLength(1);
      expect(await db.query('SELECT id FROM daily_checks')).toHaveLength(1);
    });

    it('a dropped claim leaves no record, so the next visit tries again', async () => {
      const s = open();
      const claim = await s.claimCheck('auto', due);
      await s.dropCheck(claim!);
      expect(await s.lastCheck()).toBeNull();
      expect(await s.claimCheck('auto', (last) => last === null)).not.toBeNull();
    });

    it("claims are per owner: one member's claim neither blocks nor drops another's", async () => {
      await addUser(db, 'a');
      await addUser(db, 'b');
      const a = createPortfolioStore(db, clock(), 'a');
      const b = createPortfolioStore(db, clock(), 'b');
      const notChecked = (last: string | null) => last === null;
      const claimA = await a.claimCheck('auto', notChecked);
      const claimB = await b.claimCheck('auto', notChecked);
      expect(claimA).not.toBeNull();
      expect(claimB).not.toBeNull();
      await b.dropCheck(claimA!);
      await b.recordCheck({ trigger: 'auto', positionsChecked: 9, alerts: 9, noPrice: [] }, claimA);
      expect(await a.lastCheck()).toMatchObject({ positionsChecked: 0, alerts: 0 });
    });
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

  it('upgrades a database made before accounts: rules per member, sales and alerts go with their position', async () => {
    const old = await openTestDb(false);
    await old.exec(`CREATE TABLE user_rules (id INTEGER PRIMARY KEY CHECK (id = 1), stop_loss_pct DOUBLE PRECISION NOT NULL,
      trailing_stop_pct DOUBLE PRECISION NOT NULL, take_profit_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO user_rules VALUES (1, 0.12, 0.08, '{"firstShare":0.25,"secondStepAbove":0.1,"secondShareOfRest":0.5}', 'x');
      CREATE TABLE positions (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, ticker TEXT NOT NULL,
        account TEXT NOT NULL, buy_price DOUBLE PRECISION NOT NULL, shares INTEGER NOT NULL, bought_on TEXT NOT NULL,
        peak_price DOUBLE PRECISION NOT NULL, last_verdict TEXT, status TEXT NOT NULL DEFAULT 'open', closed_on TEXT, notes TEXT);
      CREATE TABLE position_sales (id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
        position_id INTEGER NOT NULL REFERENCES positions (id), sold_on TEXT NOT NULL, shares INTEGER NOT NULL, price DOUBLE PRECISION NOT NULL);`);
    await applySchema(old);
    await applySchema(old); // a second open changes nothing
    await addUser(old, 'u1');
    const member = createPortfolioStore(old, clock(), 'u1');
    await member.saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.2 });
    expect((await createPortfolioStore(old).rules()).stopLossPct).toBe(0.12);
    expect((await member.rules()).stopLossPct).toBe(0.2);
    const id = await member.addPosition(buy);
    await member.recordSale(id, { soldOn: '2026-12-10', shares: 50, price: 3100 });
    await old.exec("DELETE FROM users WHERE id = 'u1'");
    expect(await old.query('SELECT * FROM position_sales')).toHaveLength(0);
    await old.close();
  }, DB_HOOK_TIMEOUT);

  it('an upgrade removes extra copies of a verdict change once, then keeps it once', async () => {
    const old = await openTestDb();
    const s = createPortfolioStore(old, clock());
    const id = await s.addPosition(buy);
    const v1 = await saveVerdict(old);
    const v2 = await saveVerdict(old);
    // A database from before the index: the same verdict change written three times
    await old.exec('DROP INDEX verdict_change_once');
    const vc = { type: 'verdict-change' as const, price: 4000, level: null, shares: null, fromVerdict: 'BUY' as const, toVerdict: 'WAIT' as const };
    const tp1 = { type: 'take-profit-1' as const, price: 4000, level: 4000, shares: 50 };
    for (let i = 0; i < 3; i++) {
      await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] }, v1);
    }
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc, tp1] }, v2);
    const before = await old.query<{ id: unknown }>("SELECT id FROM alerts WHERE type = 'verdict-change' ORDER BY id");
    expect(before).toHaveLength(4);

    await applySchema(old);
    expect(await old.query("SELECT id, verdict_id FROM alerts WHERE type = 'verdict-change' ORDER BY id")).toEqual([
      { id: before[0]!.id, verdict_id: v1 },
      { id: before[3]!.id, verdict_id: v2 },
    ]);
    expect(await old.query("SELECT id FROM alerts WHERE type = 'take-profit-1'")).toHaveLength(1);
    await s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] }, v1);
    expect(await old.query("SELECT id FROM alerts WHERE type = 'verdict-change'")).toHaveLength(2);
    await applySchema(old); // a second open changes nothing
    expect(await old.query("SELECT id FROM alerts WHERE type = 'verdict-change'")).toHaveLength(2);
    await old.close();
  }, DB_HOOK_TIMEOUT);

  describe('members (accounts, CALCULATIONS §14)', () => {
    const fired = { peakPrice: 3300, lastVerdict: 'WAIT' as const, alerts: [{ type: 'stop-loss' as const, price: 2500, level: 2550, shares: 200 }] };
    const member = (id: string) => createPortfolioStore(db, clock(), id);
    beforeEach(async () => {
      await addUser(db, 'a');
      await addUser(db, 'b');
    });

    it("one member can't read another's positions, rules, cash, alerts or checks", async () => {
      const a = member('a');
      const b = member('b');
      const id = await a.addPosition(buy);
      await a.saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.2 });
      await a.saveCash(500_000);
      await a.applyCheck(id, fired);
      await a.recordCheck({ trigger: 'manual', positionsChecked: 1, alerts: 1, noPrice: [] });

      expect(await b.openPositions()).toEqual([]);
      expect(await b.position(id)).toBeNull();
      expect(await b.rules()).toEqual(DEFAULT_USER_RULES);
      expect(await b.cashJpy()).toBe(0);
      expect(await b.alerts()).toEqual([]);
      expect(await b.firedTypes(id)).toEqual(new Set());
      expect(await b.lastCheck()).toBeNull();
      // and the local workspace sees none of it either
      const local = open();
      expect(await local.openPositions()).toEqual([]);
      expect(await local.alerts()).toEqual([]);
      expect(await local.lastCheck()).toBeNull();

      expect(await a.openPositions()).toHaveLength(1);
      expect((await a.rules()).stopLossPct).toBe(0.2);
      expect(await a.cashJpy()).toBe(500_000);
      expect(await a.alerts()).toHaveLength(1);
    });

    it("one member can't sell, check or mark the alerts of another's position", async () => {
      const a = member('a');
      const b = member('b');
      const id = await a.addPosition(buy);
      await a.applyCheck(id, fired);
      const [alert] = await a.alerts();

      await expect(b.recordSale(id, { soldOn: '2026-12-10', shares: 200, price: 3100 })).rejects.toMatchObject({ code: 'not_open' });
      await expect(b.applyCheck(id, { ...fired, peakPrice: 9999 })).rejects.toThrow(/not found/);
      await b.markRead(alert!.id);
      await b.markAllRead();

      const [pos] = await a.openPositions();
      expect(pos).toMatchObject({ sharesHeld: 200, peakPrice: 3300 });
      expect((await a.alerts({ unreadOnly: true }))).toHaveLength(1);
      await a.markAllRead();
      expect((await a.alerts({ unreadOnly: true }))).toHaveLength(0);
    });

    it('each member keeps their own rules row', async () => {
      await member('a').saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.2 });
      await member('b').saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.05 });
      await member('a').saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.25 });
      await open().saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.1 });
      expect(await db.query('SELECT user_id, stop_loss_pct FROM user_rules ORDER BY user_id')).toEqual([
        { user_id: 'a', stop_loss_pct: 0.25 },
        { user_id: 'b', stop_loss_pct: 0.05 },
        { user_id: null, stop_loss_pct: 0.1 },
      ]);
    });

    it('deleting a member deletes their positions, sales, alerts, rules and checks', async () => {
      const a = member('a');
      const id = await a.addPosition(buy);
      await a.recordSale(id, { soldOn: '2026-12-10', shares: 50, price: 3100 });
      await a.applyCheck(id, fired);
      await a.saveCash(1000);
      await a.recordCheck({ trigger: 'auto', positionsChecked: 1, alerts: 1, noPrice: [] });
      await member('b').addPosition(buy);
      await db.exec("DELETE FROM users WHERE id = 'a'");
      for (const table of ['position_sales', 'alerts', 'user_rules', 'daily_checks']) {
        expect(await db.query(`SELECT * FROM ${table}`)).toHaveLength(0);
      }
      expect(await db.query('SELECT user_id FROM positions')).toEqual([{ user_id: 'b' }]);
    });

    it('moves the local workspace to a member once; their own rules are kept', async () => {
      const local = open();
      const id = await local.addPosition(buy);
      await local.applyCheck(id, fired);
      await local.saveCash(700_000);
      await local.recordCheck({ trigger: 'manual', positionsChecked: 1, alerts: 1, noPrice: [] });
      await member('b').saveRules({ ...DEFAULT_USER_RULES, stopLossPct: 0.05 });

      expect(await claimLocalWorkspace(db, 'a')).toEqual({ positions: 1, checks: 1, rules: true });
      const a = member('a');
      expect(await a.openPositions()).toHaveLength(1);
      expect(await a.alerts()).toHaveLength(1);
      expect(await a.cashJpy()).toBe(700_000);
      expect(await a.lastCheck()).not.toBeNull();
      expect(await local.openPositions()).toEqual([]);
      expect(await claimLocalWorkspace(db, 'b')).toEqual({ positions: 0, checks: 0, rules: false });
      expect((await member('b').rules()).stopLossPct).toBe(0.05);
    });
  });
});

/** Logs one verdict for 7203.T (alerts point at a logged verdict) and returns its id */
async function saveVerdict(d: Db): Promise<number> {
  return createVerdictLog(d).save({
    stock: { ticker: '7203.T', name: 'Toyota', sector: 'Consumer Cyclical', industry: 'Auto Manufacturers', currency: 'JPY', financialCurrency: 'JPY' },
    source: 'full',
    price: 3000,
    dataAsOf: '2026-12-09',
    verdict: {
      recommendation: 'WAIT',
      confidence: 60,
      scores: { overall: 6, financials: 6, valuation: 6, health: 6, technical: 6, macro: 6, news: 5 },
      fairValue: 3600,
      suggestedBuyPrice: 2900,
      reasons: { bullish: [], bearish: [] },
      lynchCategory: 'stalwart',
      missingData: [],
      rewardToRisk: 2,
    },
    fairValue: { bear: 2500, bull: 4500, method: 'dcf-fcf', note: null },
    regime: 'neutral',
    regimeMosBonus: 0,
    params: DEFAULT_ENGINE_PARAMS,
    inputs: {},
  });
}

async function addUser(d: Db, id: string): Promise<void> {
  await d.query('INSERT INTO users (id, name, email, email_verified) VALUES ($1, $1, $2, true)', [id, `${id}@example.com`]);
}
