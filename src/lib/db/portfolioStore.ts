import type { VerdictRecommendation } from '@/types';
import {
  DEFAULT_USER_RULES,
  ONCE_PER_POSITION,
  type CheckAlert,
  type CheckAlertType,
  type CheckResult,
  type PositionState,
  type UserRules,
} from '@/lib/portfolio/dailyCheck';
import { normalizeTicker } from '@/lib/tickers';
import { openDatabase, DEFAULT_DB_PATH } from './verdictLog';

export type Account = 'nisa' | 'taxable';

export interface NewPosition {
  ticker: string;
  account: Account;
  buyPrice: number;
  shares: number;
  /** YYYY-MM-DD */
  boughtOn: string;
  /** Verdict when bought, so the first check can report a change */
  verdict?: VerdictRecommendation | null;
  notes?: string | null;
}

export interface Position extends PositionState {
  id: number;
  ticker: string;
  account: Account;
  boughtOn: string;
  status: 'open' | 'closed';
  closedOn: string | null;
  notes: string | null;
}

export interface StoredAlert extends CheckAlert {
  id: number;
  positionId: number;
  ticker: string;
  verdictId: number | null;
  triggeredAt: string;
  readAt: string | null;
}

export type CheckTrigger = 'auto' | 'manual';

/** One run of the daily check. */
export interface CheckRecord {
  checkedAt: string;
  trigger: CheckTrigger;
  positionsChecked: number;
  alerts: number;
  noPrice: string[];
}

/** Positions, sales, the user's rules and the alerts of the daily check (step 5b). */
export interface PortfolioStore {
  addPosition(p: NewPosition): number;
  position(id: number): Position | null;
  /** Open positions, oldest first */
  openPositions(): Position[];
  /** Records a sale; closes the position when no shares are left. Refuses more shares than held. */
  recordSale(positionId: number, sale: { soldOn: string; shares: number; price: number }): void;
  rules(): UserRules;
  saveRules(rules: UserRules): void;
  /** Cash held outside the positions, in yen (counts in the portfolio total, 5c) */
  cashJpy(): number;
  saveCash(cashJpy: number): void;
  /** Sector per ticker from the stocks the verdict log has seen (null when unknown) */
  sectorOf(ticker: string): string | null;
  /** Once-per-position alert types that have already fired */
  firedTypes(positionId: number): Set<CheckAlertType>;
  /** Saves a daily-check result: new peak, last verdict, and its alerts (one transaction) */
  applyCheck(positionId: number, result: CheckResult, verdictId?: number | null): void;
  alerts(filter?: { unreadOnly?: boolean; limit?: number }): StoredAlert[];
  markRead(alertId: number): void;
  markAllRead(): void;
  /** Records one run of the daily check (time = now) */
  recordCheck(run: Omit<CheckRecord, 'checkedAt'>): void;
  /** Most recent run of the daily check, or null */
  lastCheck(): CheckRecord | null;
  close(): void;
}

interface PositionRow {
  id: number;
  ticker: string;
  account: Account;
  buy_price: number;
  shares: number;
  bought_on: string;
  peak_price: number;
  last_verdict: VerdictRecommendation | null;
  status: 'open' | 'closed';
  closed_on: string | null;
  notes: string | null;
  sold: number;
}

interface RulesRow {
  stop_loss_pct: number;
  trailing_stop_pct: number;
  take_profit_json: string;
  risk_per_trade_pct: number;
  max_stock_pct: number;
  max_sector_pct: number;
  cash_jpy: number;
}

const POSITION_SELECT = `
  SELECT p.*, COALESCE((SELECT SUM(s.shares) FROM position_sales s WHERE s.position_id = p.id), 0) AS sold
  FROM positions p`;

const toPosition = (r: PositionRow): Position => ({
  id: r.id,
  ticker: r.ticker,
  account: r.account,
  buyPrice: r.buy_price,
  sharesBought: r.shares,
  sharesHeld: r.shares - Number(r.sold),
  boughtOn: r.bought_on,
  peakPrice: r.peak_price,
  lastVerdict: r.last_verdict,
  status: r.status,
  closedOn: r.closed_on,
  notes: r.notes,
});

export function openPortfolioStore(path: string = DEFAULT_DB_PATH, now: () => Date = () => new Date()): PortfolioStore {
  const db = openDatabase(path);
  const insertPosition = db.prepare(`
    INSERT INTO positions (ticker, account, buy_price, shares, bought_on, peak_price, last_verdict, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  const getPosition = db.prepare(`${POSITION_SELECT} WHERE p.id = ?`);
  const listOpen = db.prepare(`${POSITION_SELECT} WHERE p.status = 'open' ORDER BY p.bought_on, p.id`);
  const insertSale = db.prepare('INSERT INTO position_sales (position_id, sold_on, shares, price) VALUES (?, ?, ?, ?)');
  const closePosition = db.prepare("UPDATE positions SET status = 'closed', closed_on = ? WHERE id = ?");
  const getRules = db.prepare('SELECT * FROM user_rules WHERE id = 1');
  const upsertRules = db.prepare(`
    INSERT INTO user_rules (id, stop_loss_pct, trailing_stop_pct, take_profit_json, risk_per_trade_pct, max_stock_pct, max_sector_pct, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET stop_loss_pct = excluded.stop_loss_pct, trailing_stop_pct = excluded.trailing_stop_pct,
      take_profit_json = excluded.take_profit_json, risk_per_trade_pct = excluded.risk_per_trade_pct,
      max_stock_pct = excluded.max_stock_pct, max_sector_pct = excluded.max_sector_pct, updated_at = excluded.updated_at`);
  const setCash = db.prepare('UPDATE user_rules SET cash_jpy = ?, updated_at = ? WHERE id = 1');
  const getSector = db.prepare('SELECT sector FROM stocks WHERE ticker = ?');
  const fired = db.prepare("SELECT DISTINCT type FROM alerts WHERE position_id = ? AND type <> 'verdict-change'");
  const updateState = db.prepare('UPDATE positions SET peak_price = ?, last_verdict = ? WHERE id = ?');
  const insertAlert = db.prepare(`
    INSERT OR IGNORE INTO alerts (position_id, verdict_id, type, details_json, triggered_at) VALUES (?, ?, ?, ?, ?)`);
  const setRead = db.prepare('UPDATE alerts SET read_at = ? WHERE id = ? AND read_at IS NULL');
  const setAllRead = db.prepare('UPDATE alerts SET read_at = ? WHERE read_at IS NULL');
  const insertCheck = db.prepare(
    'INSERT INTO daily_checks (checked_at, trigger, positions_checked, alerts, no_price_json) VALUES (?, ?, ?, ?, ?)'
  );
  const latestCheck = db.prepare('SELECT * FROM daily_checks ORDER BY checked_at DESC, id DESC LIMIT 1');

  const rules = (): UserRules => {
    const row = getRules.get() as RulesRow | undefined;
    if (!row) {
      return { ...DEFAULT_USER_RULES, takeProfit: { ...DEFAULT_USER_RULES.takeProfit } };
    }
    return {
      stopLossPct: row.stop_loss_pct,
      trailingStopPct: row.trailing_stop_pct,
      takeProfit: JSON.parse(row.take_profit_json) as UserRules['takeProfit'],
      riskPerTradePct: row.risk_per_trade_pct,
      maxStockPct: row.max_stock_pct,
      maxSectorPct: row.max_sector_pct,
    };
  };
  const saveRules = (r: UserRules) => {
    upsertRules.run(
      r.stopLossPct, r.trailingStopPct, JSON.stringify(r.takeProfit), r.riskPerTradePct, r.maxStockPct, r.maxSectorPct, now().toISOString()
    );
  };

  const position = (id: number): Position | null => {
    const row = getPosition.get(id) as PositionRow | undefined;
    return row ? toPosition(row) : null;
  };

  const inTransaction = (fn: () => void) => {
    db.exec('BEGIN');
    try {
      fn();
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };

  return {
    addPosition(p) {
      if (!(p.buyPrice > 0) || !Number.isInteger(p.shares) || p.shares <= 0) {
        throw new Error('buy price must be > 0 and shares a positive whole number');
      }
      const r = insertPosition.run(
        normalizeTicker(p.ticker), p.account, p.buyPrice, p.shares, p.boughtOn, p.buyPrice, p.verdict ?? null, p.notes ?? null
      );
      return Number(r.lastInsertRowid);
    },
    position,
    openPositions() {
      return (listOpen.all() as unknown as PositionRow[]).map(toPosition);
    },
    recordSale(positionId, sale) {
      const pos = position(positionId);
      if (!pos || pos.status !== 'open') {
        throw new Error(`position ${positionId} is not open`);
      }
      if (!Number.isInteger(sale.shares) || sale.shares <= 0 || sale.shares > pos.sharesHeld) {
        throw new Error(`can sell 1–${pos.sharesHeld} shares of position ${positionId}`);
      }
      inTransaction(() => {
        insertSale.run(positionId, sale.soldOn, sale.shares, sale.price);
        if (sale.shares === pos.sharesHeld) {
          closePosition.run(sale.soldOn, positionId);
        }
      });
    },
    rules,
    saveRules,
    cashJpy() {
      return (getRules.get() as RulesRow | undefined)?.cash_jpy ?? 0;
    },
    saveCash(cashJpy) {
      if (!(cashJpy >= 0) || !Number.isFinite(cashJpy)) {
        throw new Error('cash must be 0 or more');
      }
      if (!getRules.get()) {
        saveRules(rules());
      }
      setCash.run(cashJpy, now().toISOString());
    },
    sectorOf(ticker) {
      return (getSector.get(ticker) as { sector: string | null } | undefined)?.sector || null;
    },
    firedTypes(positionId) {
      const rows = fired.all(positionId) as { type: CheckAlertType }[];
      return new Set(rows.map((r) => r.type).filter((t) => ONCE_PER_POSITION.includes(t)));
    },
    applyCheck(positionId, result, verdictId = null) {
      const at = now().toISOString();
      inTransaction(() => {
        updateState.run(result.peakPrice, result.lastVerdict, positionId);
        for (const a of result.alerts) {
          const { type, ...details } = a;
          insertAlert.run(positionId, verdictId, type, JSON.stringify(details), at);
        }
      });
    },
    alerts(filter = {}) {
      const where = filter.unreadOnly ? 'WHERE a.read_at IS NULL' : '';
      const limit = Math.max(1, Math.floor(filter.limit ?? 100));
      const rows = db
        .prepare(`
          SELECT a.*, p.ticker FROM alerts a JOIN positions p ON p.id = a.position_id
          ${where} ORDER BY a.triggered_at DESC, a.id DESC LIMIT ${limit}`)
        .all() as {
        id: number; position_id: number; ticker: string; verdict_id: number | null; type: CheckAlertType;
        details_json: string; triggered_at: string; read_at: string | null;
      }[];
      return rows.map((r) => ({
        ...(JSON.parse(r.details_json) as Omit<CheckAlert, 'type'>),
        type: r.type,
        id: r.id,
        positionId: r.position_id,
        ticker: r.ticker,
        verdictId: r.verdict_id,
        triggeredAt: r.triggered_at,
        readAt: r.read_at,
      }));
    },
    markRead(alertId) {
      setRead.run(now().toISOString(), alertId);
    },
    markAllRead() {
      setAllRead.run(now().toISOString());
    },
    recordCheck(run) {
      insertCheck.run(now().toISOString(), run.trigger, run.positionsChecked, run.alerts, JSON.stringify(run.noPrice));
    },
    lastCheck() {
      const r = latestCheck.get() as
        | { checked_at: string; trigger: CheckTrigger; positions_checked: number; alerts: number; no_price_json: string }
        | undefined;
      return r
        ? { checkedAt: r.checked_at, trigger: r.trigger, positionsChecked: r.positions_checked, alerts: r.alerts, noPrice: JSON.parse(r.no_price_json) as string[] }
        : null;
    },
    close() {
      db.close();
    },
  };
}
