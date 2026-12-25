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
import { num, type Db } from './client';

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
  addPosition(p: NewPosition): Promise<number>;
  position(id: number): Promise<Position | null>;
  /** Open positions, oldest first */
  openPositions(): Promise<Position[]>;
  /** Records a sale; closes the position when no shares are left. Refuses more shares than held. */
  recordSale(positionId: number, sale: { soldOn: string; shares: number; price: number }): Promise<void>;
  rules(): Promise<UserRules>;
  saveRules(rules: UserRules): Promise<void>;
  /** Cash held outside the positions, in yen (counts in the portfolio total, 5c) */
  cashJpy(): Promise<number>;
  saveCash(cashJpy: number): Promise<void>;
  /** Sector per ticker from the stocks the verdict log has seen (null when unknown) */
  sectorOf(ticker: string): Promise<string | null>;
  /** Once-per-position alert types that have already fired */
  firedTypes(positionId: number): Promise<Set<CheckAlertType>>;
  /** Saves a daily-check result: new peak, last verdict, and its alerts (one transaction) */
  applyCheck(positionId: number, result: CheckResult, verdictId?: number | null): Promise<void>;
  alerts(filter?: { unreadOnly?: boolean; limit?: number }): Promise<StoredAlert[]>;
  markRead(alertId: number): Promise<void>;
  markAllRead(): Promise<void>;
  /** Records one run of the daily check (time = now) */
  recordCheck(run: Omit<CheckRecord, 'checkedAt'>): Promise<void>;
  /** Most recent run of the daily check, or null */
  lastCheck(): Promise<CheckRecord | null>;
}

interface PositionRow {
  id: unknown;
  ticker: string;
  account: Account;
  buy_price: unknown;
  shares: unknown;
  bought_on: string;
  peak_price: unknown;
  last_verdict: VerdictRecommendation | null;
  status: 'open' | 'closed';
  closed_on: string | null;
  notes: string | null;
  sold: unknown;
}

interface RulesRow {
  stop_loss_pct: unknown;
  trailing_stop_pct: unknown;
  take_profit_json: string;
  risk_per_trade_pct: unknown;
  max_stock_pct: unknown;
  max_sector_pct: unknown;
  cash_jpy: unknown;
}

const POSITION_SELECT = `
  SELECT p.*, COALESCE((SELECT SUM(s.shares) FROM position_sales s WHERE s.position_id = p.id), 0) AS sold
  FROM positions p`;

const toPosition = (r: PositionRow): Position => ({
  id: num(r.id),
  ticker: r.ticker,
  account: r.account,
  buyPrice: num(r.buy_price),
  sharesBought: num(r.shares),
  sharesHeld: num(r.shares) - num(r.sold),
  boughtOn: r.bought_on,
  peakPrice: num(r.peak_price),
  lastVerdict: r.last_verdict,
  status: r.status,
  closedOn: r.closed_on,
  notes: r.notes,
});

const UPSERT_RULES = `
  INSERT INTO user_rules (id, stop_loss_pct, trailing_stop_pct, take_profit_json, risk_per_trade_pct, max_stock_pct, max_sector_pct, updated_at)
  VALUES (1, $1, $2, $3, $4, $5, $6, $7)
  ON CONFLICT (id) DO UPDATE SET stop_loss_pct = excluded.stop_loss_pct, trailing_stop_pct = excluded.trailing_stop_pct,
    take_profit_json = excluded.take_profit_json, risk_per_trade_pct = excluded.risk_per_trade_pct,
    max_stock_pct = excluded.max_stock_pct, max_sector_pct = excluded.max_sector_pct, updated_at = excluded.updated_at`;

export function createPortfolioStore(db: Db, now: () => Date = () => new Date()): PortfolioStore {
  const rulesRow = async (): Promise<RulesRow | undefined> => (await db.query<RulesRow>('SELECT * FROM user_rules WHERE id = 1'))[0];

  const rules = async (): Promise<UserRules> => {
    const row = await rulesRow();
    if (!row) {
      return { ...DEFAULT_USER_RULES, takeProfit: { ...DEFAULT_USER_RULES.takeProfit } };
    }
    return {
      stopLossPct: num(row.stop_loss_pct),
      trailingStopPct: num(row.trailing_stop_pct),
      takeProfit: JSON.parse(row.take_profit_json) as UserRules['takeProfit'],
      riskPerTradePct: num(row.risk_per_trade_pct),
      maxStockPct: num(row.max_stock_pct),
      maxSectorPct: num(row.max_sector_pct),
    };
  };
  const saveRules = async (r: UserRules) => {
    await db.query(UPSERT_RULES, [
      r.stopLossPct, r.trailingStopPct, JSON.stringify(r.takeProfit), r.riskPerTradePct, r.maxStockPct, r.maxSectorPct, now().toISOString(),
    ]);
  };

  const position = async (id: number): Promise<Position | null> => {
    const rows = await db.query<PositionRow>(`${POSITION_SELECT} WHERE p.id = $1`, [id]);
    return rows[0] ? toPosition(rows[0]) : null;
  };

  return {
    async addPosition(p) {
      if (!(p.buyPrice > 0) || !Number.isInteger(p.shares) || p.shares <= 0) {
        throw new Error('buy price must be > 0 and shares a positive whole number');
      }
      const rows = await db.query<{ id: unknown }>(
        `INSERT INTO positions (ticker, account, buy_price, shares, bought_on, peak_price, last_verdict, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [normalizeTicker(p.ticker), p.account, p.buyPrice, p.shares, p.boughtOn, p.buyPrice, p.verdict ?? null, p.notes ?? null]
      );
      return num(rows[0]?.id);
    },
    position,
    async openPositions() {
      return (await db.query<PositionRow>(`${POSITION_SELECT} WHERE p.status = 'open' ORDER BY p.bought_on, p.id`)).map(toPosition);
    },
    async recordSale(positionId, sale) {
      const pos = await position(positionId);
      if (!pos || pos.status !== 'open') {
        throw new Error(`position ${positionId} is not open`);
      }
      if (!Number.isInteger(sale.shares) || sale.shares <= 0 || sale.shares > pos.sharesHeld) {
        throw new Error(`can sell 1–${pos.sharesHeld} shares of position ${positionId}`);
      }
      await db.transaction(async (tx) => {
        await tx.query('INSERT INTO position_sales (position_id, sold_on, shares, price) VALUES ($1, $2, $3, $4)', [
          positionId, sale.soldOn, sale.shares, sale.price,
        ]);
        if (sale.shares === pos.sharesHeld) {
          await tx.query("UPDATE positions SET status = 'closed', closed_on = $1 WHERE id = $2", [sale.soldOn, positionId]);
        }
      });
    },
    rules,
    saveRules,
    async cashJpy() {
      const row = await rulesRow();
      return row ? num(row.cash_jpy) : 0;
    },
    async saveCash(cashJpy) {
      if (!(cashJpy >= 0) || !Number.isFinite(cashJpy)) {
        throw new Error('cash must be 0 or more');
      }
      if (!(await rulesRow())) {
        await saveRules(await rules());
      }
      await db.query('UPDATE user_rules SET cash_jpy = $1, updated_at = $2 WHERE id = 1', [cashJpy, now().toISOString()]);
    },
    async sectorOf(ticker) {
      const rows = await db.query<{ sector: string | null }>('SELECT sector FROM stocks WHERE ticker = $1', [ticker]);
      return rows[0]?.sector || null;
    },
    async firedTypes(positionId) {
      const rows = await db.query<{ type: CheckAlertType }>(
        "SELECT DISTINCT type FROM alerts WHERE position_id = $1 AND type <> 'verdict-change'",
        [positionId]
      );
      return new Set(rows.map((r) => r.type).filter((t) => ONCE_PER_POSITION.includes(t)));
    },
    async applyCheck(positionId, result, verdictId = null) {
      const at = now().toISOString();
      await db.transaction(async (tx) => {
        await tx.query('UPDATE positions SET peak_price = $1, last_verdict = $2 WHERE id = $3', [result.peakPrice, result.lastVerdict, positionId]);
        for (const a of result.alerts) {
          const { type, ...details } = a;
          await tx.query(
            `INSERT INTO alerts (position_id, verdict_id, type, details_json, triggered_at) VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT DO NOTHING`,
            [positionId, verdictId, type, JSON.stringify(details), at]
          );
        }
      });
    },
    async alerts(filter = {}) {
      const where = filter.unreadOnly ? 'WHERE a.read_at IS NULL' : '';
      const limit = Math.max(1, Math.floor(filter.limit ?? 100));
      const rows = await db.query<{
        id: unknown; position_id: unknown; ticker: string; verdict_id: unknown; type: CheckAlertType;
        details_json: string; triggered_at: string; read_at: string | null;
      }>(
        `SELECT a.*, p.ticker FROM alerts a JOIN positions p ON p.id = a.position_id
         ${where} ORDER BY a.triggered_at DESC, a.id DESC LIMIT $1`,
        [limit]
      );
      return rows.map((r) => ({
        ...(JSON.parse(r.details_json) as Omit<CheckAlert, 'type'>),
        type: r.type,
        id: num(r.id),
        positionId: num(r.position_id),
        ticker: r.ticker,
        verdictId: r.verdict_id === null ? null : num(r.verdict_id),
        triggeredAt: r.triggered_at,
        readAt: r.read_at,
      }));
    },
    async markRead(alertId) {
      await db.query('UPDATE alerts SET read_at = $1 WHERE id = $2 AND read_at IS NULL', [now().toISOString(), alertId]);
    },
    async markAllRead() {
      await db.query('UPDATE alerts SET read_at = $1 WHERE read_at IS NULL', [now().toISOString()]);
    },
    async recordCheck(run) {
      await db.query(
        'INSERT INTO daily_checks (checked_at, trigger, positions_checked, alerts, no_price_json) VALUES ($1, $2, $3, $4, $5)',
        [now().toISOString(), run.trigger, run.positionsChecked, run.alerts, JSON.stringify(run.noPrice)]
      );
    },
    async lastCheck() {
      const rows = await db.query<{ checked_at: string; trigger: CheckTrigger; positions_checked: unknown; alerts: unknown; no_price_json: string }>(
        'SELECT * FROM daily_checks ORDER BY checked_at DESC, id DESC LIMIT 1'
      );
      const r = rows[0];
      return r
        ? { checkedAt: r.checked_at, trigger: r.trigger, positionsChecked: num(r.positions_checked), alerts: num(r.alerts), noPrice: JSON.parse(r.no_price_json) as string[] }
        : null;
    },
  };
}
