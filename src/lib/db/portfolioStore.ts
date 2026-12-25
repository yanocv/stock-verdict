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
import { PortfolioError } from '@/lib/portfolio/errors';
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
  /**
   * Records a sale; closes the position when no shares are left. Refuses
   * (PortfolioError) a closed position, more shares than held, and a sale
   * dated before the buy.
   */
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
  /**
   * Claims a run of the daily check: under a lock per owner, records a run
   * now when `isDue(time of the last run)` says one is due and returns its
   * id, else null. Two page loads at once then run one automatic check, not
   * two; `recordCheck` with the id fills in its result.
   */
  claimCheck(trigger: CheckTrigger, isDue: (lastCheckedAt: string | null) => boolean): Promise<number | null>;
  /** Records one run of the daily check (time = now), or fills in the run `claimId` claimed */
  recordCheck(run: Omit<CheckRecord, 'checkedAt'>, claimId?: number | null): Promise<void>;
  /** Removes a claimed run whose check failed, so the next visit tries again */
  dropCheck(claimId: number): Promise<void>;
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

/** Lock class of the daily check (with the owner as the second key); any fixed number */
const DAILY_CHECK_LOCK = 52_310_002;

/** Rows of one owner: `$n` is the member's id, or null for the local workspace. */
const OWNED_BY = (column: string, n: number) => `${column} IS NOT DISTINCT FROM $${n}`;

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

const UPDATE_RULES = `
  UPDATE user_rules SET stop_loss_pct = $1, trailing_stop_pct = $2, take_profit_json = $3, risk_per_trade_pct = $4,
    max_stock_pct = $5, max_sector_pct = $6, updated_at = $7
  WHERE ${OWNED_BY('user_id', 8)} RETURNING id`;
const INSERT_RULES = `
  INSERT INTO user_rules (stop_loss_pct, trailing_stop_pct, take_profit_json, risk_per_trade_pct, max_stock_pct, max_sector_pct, updated_at, user_id)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`;

/**
 * The portfolio of one owner (CALCULATIONS §11, §14): `userId` is the signed-in
 * member, null the local workspace used without signing in. Every read and
 * write is limited to that owner's rows; a position id of another owner reads
 * as missing and can't be sold, checked or have its alerts marked.
 */
export function createPortfolioStore(db: Db, now: () => Date = () => new Date(), userId: string | null = null): PortfolioStore {
  const rulesRow = async (): Promise<RulesRow | undefined> =>
    (await db.query<RulesRow>(`SELECT * FROM user_rules WHERE ${OWNED_BY('user_id', 1)}`, [userId]))[0];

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
    const params = [
      r.stopLossPct, r.trailingStopPct, JSON.stringify(r.takeProfit), r.riskPerTradePct, r.maxStockPct, r.maxSectorPct, now().toISOString(), userId,
    ];
    await db.transaction(async (tx) => {
      if ((await tx.query(UPDATE_RULES, params)).length === 0) {
        await tx.query(INSERT_RULES, params);
      }
    });
  };

  const position = async (id: number): Promise<Position | null> => {
    const rows = await db.query<PositionRow>(`${POSITION_SELECT} WHERE p.id = $1 AND ${OWNED_BY('p.user_id', 2)}`, [id, userId]);
    return rows[0] ? toPosition(rows[0]) : null;
  };

  return {
    async addPosition(p) {
      if (!(p.buyPrice > 0) || !Number.isInteger(p.shares) || p.shares <= 0) {
        throw new PortfolioError('invalid');
      }
      const rows = await db.query<{ id: unknown }>(
        `INSERT INTO positions (ticker, account, buy_price, shares, bought_on, peak_price, last_verdict, notes, user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [normalizeTicker(p.ticker), p.account, p.buyPrice, p.shares, p.boughtOn, p.buyPrice, p.verdict ?? null, p.notes ?? null, userId]
      );
      return num(rows[0]?.id);
    },
    position,
    async openPositions() {
      return (await db.query<PositionRow>(
        `${POSITION_SELECT} WHERE p.status = 'open' AND ${OWNED_BY('p.user_id', 1)} ORDER BY p.bought_on, p.id`,
        [userId]
      )).map(toPosition);
    },
    async recordSale(positionId, sale) {
      const pos = await position(positionId);
      if (!pos || pos.status !== 'open') {
        throw new PortfolioError('not_open');
      }
      if (!Number.isInteger(sale.shares) || sale.shares <= 0 || sale.shares > pos.sharesHeld) {
        throw new PortfolioError('too_many_shares', { max: pos.sharesHeld });
      }
      if (sale.soldOn < pos.boughtOn) {
        throw new PortfolioError('sold_before_bought');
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
        throw new PortfolioError('invalid');
      }
      if (!(await rulesRow())) {
        await saveRules(await rules());
      }
      await db.query(`UPDATE user_rules SET cash_jpy = $1, updated_at = $2 WHERE ${OWNED_BY('user_id', 3)}`, [cashJpy, now().toISOString(), userId]);
    },
    async sectorOf(ticker) {
      const rows = await db.query<{ sector: string | null }>('SELECT sector FROM stocks WHERE ticker = $1', [ticker]);
      return rows[0]?.sector || null;
    },
    async firedTypes(positionId) {
      const rows = await db.query<{ type: CheckAlertType }>(
        `SELECT DISTINCT a.type FROM alerts a JOIN positions p ON p.id = a.position_id
         WHERE a.position_id = $1 AND ${OWNED_BY('p.user_id', 2)} AND a.type <> 'verdict-change'`,
        [positionId, userId]
      );
      return new Set(rows.map((r) => r.type).filter((t) => ONCE_PER_POSITION.includes(t)));
    },
    async applyCheck(positionId, result, verdictId = null) {
      const at = now().toISOString();
      await db.transaction(async (tx) => {
        const owned = await tx.query(
          `UPDATE positions SET peak_price = $1, last_verdict = $2 WHERE id = $3 AND ${OWNED_BY('user_id', 4)} RETURNING id`,
          [result.peakPrice, result.lastVerdict, positionId, userId]
        );
        if (owned.length === 0) {
          throw new Error(`position ${positionId} not found`);
        }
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
      const unread = filter.unreadOnly ? 'AND a.read_at IS NULL' : '';
      const limit = Math.max(1, Math.floor(filter.limit ?? 100));
      const rows = await db.query<{
        id: unknown; position_id: unknown; ticker: string; verdict_id: unknown; type: CheckAlertType;
        details_json: string; triggered_at: string; read_at: string | null;
      }>(
        `SELECT a.*, p.ticker FROM alerts a JOIN positions p ON p.id = a.position_id
         WHERE ${OWNED_BY('p.user_id', 2)} ${unread} ORDER BY a.triggered_at DESC, a.id DESC LIMIT $1`,
        [limit, userId]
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
      await db.query(
        `UPDATE alerts a SET read_at = $1 FROM positions p
         WHERE p.id = a.position_id AND a.id = $2 AND a.read_at IS NULL AND ${OWNED_BY('p.user_id', 3)}`,
        [now().toISOString(), alertId, userId]
      );
    },
    async markAllRead() {
      await db.query(
        `UPDATE alerts a SET read_at = $1 FROM positions p
         WHERE p.id = a.position_id AND a.read_at IS NULL AND ${OWNED_BY('p.user_id', 2)}`,
        [now().toISOString(), userId]
      );
    },
    async claimCheck(trigger, isDue) {
      return db.transaction(async (tx) => {
        // Held until this transaction ends: a second claim for the same owner waits here, then sees this run
        await tx.query('SELECT pg_advisory_xact_lock($1::int, hashtext($2::text))', [DAILY_CHECK_LOCK, userId ?? 'local']);
        const [last] = await tx.query<{ checked_at: string }>(
          `SELECT checked_at FROM daily_checks WHERE ${OWNED_BY('user_id', 1)} ORDER BY checked_at DESC, id DESC LIMIT 1`,
          [userId]
        );
        if (!isDue(last?.checked_at ?? null)) {return null;}
        const [row] = await tx.query<{ id: unknown }>(
          `INSERT INTO daily_checks (checked_at, trigger, positions_checked, alerts, no_price_json, user_id)
           VALUES ($1, $2, 0, 0, '[]', $3) RETURNING id`,
          [now().toISOString(), trigger, userId]
        );
        return num(row?.id);
      });
    },
    async recordCheck(run, claimId = null) {
      if (claimId !== null) {
        await db.query(
          `UPDATE daily_checks SET positions_checked = $1, alerts = $2, no_price_json = $3 WHERE id = $4 AND ${OWNED_BY('user_id', 5)}`,
          [run.positionsChecked, run.alerts, JSON.stringify(run.noPrice), claimId, userId]
        );
        return;
      }
      await db.query(
        'INSERT INTO daily_checks (checked_at, trigger, positions_checked, alerts, no_price_json, user_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [now().toISOString(), run.trigger, run.positionsChecked, run.alerts, JSON.stringify(run.noPrice), userId]
      );
    },
    async dropCheck(claimId) {
      await db.query(`DELETE FROM daily_checks WHERE id = $1 AND ${OWNED_BY('user_id', 2)}`, [claimId, userId]);
    },
    async lastCheck() {
      const rows = await db.query<{ checked_at: string; trigger: CheckTrigger; positions_checked: unknown; alerts: unknown; no_price_json: string }>(
        `SELECT * FROM daily_checks WHERE ${OWNED_BY('user_id', 1)} ORDER BY checked_at DESC, id DESC LIMIT 1`,
        [userId]
      );
      const r = rows[0];
      return r
        ? { checkedAt: r.checked_at, trigger: r.trigger, positionsChecked: num(r.positions_checked), alerts: num(r.alerts), noPrice: JSON.parse(r.no_price_json) as string[] }
        : null;
    },
  };
}

/** What `claimLocalWorkspace` moved. */
export interface ClaimResult {
  positions: number;
  checks: number;
  rules: boolean;
}

/**
 * Moves the local workspace (rows with no user_id: everything saved before
 * accounts) to one member, in one transaction (CALCULATIONS §14). Positions
 * (with their sales and alerts) and check runs move; the local rules move
 * only when the member has none of their own. Running it again moves nothing.
 */
export async function claimLocalWorkspace(db: Db, userId: string): Promise<ClaimResult> {
  return db.transaction(async (tx) => {
    const positions = await tx.query('UPDATE positions SET user_id = $1 WHERE user_id IS NULL RETURNING id', [userId]);
    const checks = await tx.query('UPDATE daily_checks SET user_id = $1 WHERE user_id IS NULL RETURNING id', [userId]);
    const rules = await tx.query(
      `UPDATE user_rules SET user_id = $1 WHERE user_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM user_rules mine WHERE mine.user_id = $1) RETURNING id`,
      [userId]
    );
    return { positions: positions.length, checks: checks.length, rules: rules.length > 0 };
  });
}
