// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openPortfolioStore } from './portfolioStore';
import { DEFAULT_USER_RULES } from '@/lib/portfolio/dailyCheck';

const clock = () => {
  let t = Date.parse('2026-12-09T00:00:00Z');
  return () => new Date((t += 60_000));
};
const open = () => openPortfolioStore(':memory:', clock());
const buy = { ticker: '7203', account: 'nisa' as const, buyPrice: 3000, shares: 200, boughtOn: '2026-12-09', verdict: 'BUY' as const };

describe('portfolio store (SQLite)', () => {
  it('adds a position with the ticker normalised and the peak at the buy price', () => {
    const s = open();
    const id = s.addPosition(buy);
    expect(s.position(id)).toMatchObject({
      ticker: '7203.T', account: 'nisa', buyPrice: 3000, sharesBought: 200, sharesHeld: 200, peakPrice: 3000, lastVerdict: 'BUY', status: 'open',
    });
    expect(s.openPositions()).toHaveLength(1);
    s.close();
  });

  it('refuses bad input', () => {
    const s = open();
    expect(() => s.addPosition({ ...buy, shares: 0 })).toThrow();
    expect(() => s.addPosition({ ...buy, shares: 1.5 })).toThrow();
    expect(() => s.addPosition({ ...buy, buyPrice: 0 })).toThrow();
    s.close();
  });

  it('sales reduce the shares held and close the position at zero', () => {
    const s = open();
    const id = s.addPosition(buy);
    s.recordSale(id, { soldOn: '2026-12-10', shares: 50, price: 3500 });
    expect(s.position(id)!.sharesHeld).toBe(150);
    expect(() => s.recordSale(id, { soldOn: '2026-12-10', shares: 151, price: 3500 })).toThrow();
    s.recordSale(id, { soldOn: '2026-12-11', shares: 150, price: 3600 });
    expect(s.position(id)).toMatchObject({ sharesHeld: 0, status: 'closed', closedOn: '2026-12-11' });
    expect(s.openPositions()).toHaveLength(0);
    expect(() => s.recordSale(id, { soldOn: '2026-12-12', shares: 1, price: 3600 })).toThrow(/not open/);
    s.close();
  });

  it('rules default to the card exit plan until saved', () => {
    const s = open();
    expect(s.rules()).toEqual(DEFAULT_USER_RULES);
    const mine = { ...DEFAULT_USER_RULES, trailingStopPct: 0.08 };
    s.saveRules(mine);
    expect(s.rules()).toEqual(mine);
    s.close();
  });

  it('applyCheck saves peak, verdict and alerts; once-per-position alerts are kept once', () => {
    const s = open();
    const id = s.addPosition(buy);
    const tp1 = { type: 'take-profit-1' as const, price: 4000, level: 4000, shares: 50 };
    s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [tp1] });
    s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [tp1] });
    expect(s.position(id)).toMatchObject({ peakPrice: 4000, lastVerdict: 'WAIT' });
    expect(s.firedTypes(id)).toEqual(new Set(['take-profit-1']));
    const vc = { type: 'verdict-change' as const, price: 4000, level: null, shares: null, fromVerdict: 'BUY' as const, toVerdict: 'WAIT' as const };
    s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] });
    s.applyCheck(id, { peakPrice: 4000, lastVerdict: 'WAIT', alerts: [vc] });
    const all = s.alerts();
    expect(all.map((a) => a.type)).toEqual(['verdict-change', 'verdict-change', 'take-profit-1']);
    expect(all[2]).toMatchObject({ ticker: '7203.T', level: 4000, shares: 50, readAt: null });
    s.markRead(all[0]!.id);
    expect(s.alerts({ unreadOnly: true })).toHaveLength(2);
    s.markAllRead();
    expect(s.alerts({ unreadOnly: true })).toHaveLength(0);
    s.close();
  });

  it('cash: 0 until saved, refuses negatives, kept when rules are saved', () => {
    const s = open();
    expect(s.cashJpy()).toBe(0);
    s.saveCash(1_500_000);
    expect(s.cashJpy()).toBe(1_500_000);
    s.saveRules({ ...DEFAULT_USER_RULES, maxStockPct: 0.25 });
    expect(s.cashJpy()).toBe(1_500_000);
    expect(s.rules().maxStockPct).toBe(0.25);
    expect(() => s.saveCash(-1)).toThrow();
    s.close();
  });

  it('sector comes from the stocks the verdict log has seen', () => {
    const s = open();
    expect(s.sectorOf('7203.T')).toBeNull();
    s.close();
  });

  it('upgrades a database made before the risk columns existed', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'kabucheck-')), 'old.db');
    const old = new DatabaseSync(file);
    old.exec(`CREATE TABLE user_rules (id INTEGER PRIMARY KEY CHECK (id = 1), stop_loss_pct REAL NOT NULL,
      trailing_stop_pct REAL NOT NULL, take_profit_json TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO user_rules VALUES (1, 0.12, 0.08, '{"firstShare":0.25,"secondStepAbove":0.1,"secondShareOfRest":0.5}', 'x');`);
    old.close();
    const s = openPortfolioStore(file);
    expect(s.rules()).toMatchObject({ stopLossPct: 0.12, trailingStopPct: 0.08, riskPerTradePct: 0.01, maxStockPct: 0.2, maxSectorPct: 0.3 });
    expect(s.cashJpy()).toBe(0);
    s.close();
  });
});
