import type { VerdictRecommendation } from '@/types';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';

/**
 * Daily check of one held position against the user's own rules (ENGINE_SPEC
 * §10.3 step 5b, CALCULATIONS §11). Pure: no database, no prices fetched.
 *
 * Alerts describe a price level and the user's own rule ("your 20% stop-loss
 * was hit"), never an instruction to sell (Japan FIEA).
 */

/** The user's exit rules (one set for now; `user_rules` table). */
export interface UserRules {
  /** Stop-loss below the buy price (decimal) */
  stopLossPct: number;
  /** Trailing stop below the highest price since buying (decimal), for the last part */
  trailingStopPct: number;
  /** Take-profit steps: `firstShare` of the shares bought at fair value, then
   *  `secondShareOfRest` of the rest at fair value × (1 + `secondStepAbove`) */
  takeProfit: { firstShare: number; secondStepAbove: number; secondShareOfRest: number };
  /** Most a fall to one position's stop may cost, as a share of the portfolio (5c) */
  riskPerTradePct: number;
  /** Most one stock may weigh in the portfolio (5c) */
  maxStockPct: number;
  /** Most one sector may weigh in the portfolio (5c, the "theme cap") */
  maxSectorPct: number;
}

/**
 * Defaults: the same stop (−20%, weekly closes) and exit plan the verdict card shows (§10.4.2),
 * 10% trailing stop; risk 1% of the portfolio per position (§2.5: 1–2%),
 * 20% per stock, 30% per sector (§2.5 theme cap).
 */
export const DEFAULT_USER_RULES: UserRules = {
  stopLossPct: DEFAULT_ENGINE_PARAMS.verdict.stopLossPct,
  trailingStopPct: 0.1,
  takeProfit: { ...DEFAULT_ENGINE_PARAMS.verdict.exitPlan },
  riskPerTradePct: 0.01,
  maxStockPct: 0.2,
  maxSectorPct: 0.3,
};

export type CheckAlertType = 'stop-loss' | 'take-profit-1' | 'take-profit-2' | 'trailing-stop' | 'verdict-change';

/** Alert types that fire at most once per position. */
export const ONCE_PER_POSITION: readonly CheckAlertType[] = ['stop-loss', 'take-profit-1', 'take-profit-2', 'trailing-stop'];

export interface CheckAlert {
  type: CheckAlertType;
  /** Price the check used */
  price: number;
  /** The level that was crossed (null for a verdict change) */
  level: number | null;
  /** Shares the user's rule covers at this step, whole shares (null for a verdict change) */
  shares: number | null;
  fromVerdict?: VerdictRecommendation;
  toVerdict?: VerdictRecommendation;
  /** A stop-loss hit on an earlier week's close: the date of that close (YYYY-MM-DD) */
  weekOf?: string;
}

export interface PositionState {
  buyPrice: number;
  sharesBought: number;
  sharesHeld: number;
  /** Highest price seen since buying (starts at the buy price) */
  peakPrice: number;
  /** Verdict at the previous check (or when bought) */
  lastVerdict: VerdictRecommendation | null;
}

export interface CheckInput {
  position: PositionState;
  /** Today's price */
  price: number;
  /** Fair value of the latest verdict; null → no take-profit checks */
  fairValue: number | null;
  /** Recommendation of the latest verdict, when there is one */
  verdict: VerdictRecommendation | null;
  /** Once-per-position alerts already fired for this position */
  alreadyFired: ReadonlySet<CheckAlertType>;
  /**
   * The price is the week's last close (`isWeekClose`). With the weekly stop
   * basis today's price counts for the stop-loss only then; omitted = counts
   */
  weekClose?: boolean;
  /**
   * Closes of the weeks finished since the buy date, oldest first
   * (`finishedWeekCloses`). With the weekly stop basis the stop-loss is also
   * checked on each, so a week counts even when no check ran between its
   * close and the next Monday's open (CALCULATIONS §11)
   */
  weekCloses?: readonly { date: string; close: number }[];
}

export interface CheckResult {
  peakPrice: number;
  lastVerdict: VerdictRecommendation | null;
  alerts: CheckAlert[];
}

/**
 * What hit the stop-loss, if anything. Daily basis: today's price. Weekly
 * basis: the first finished week since the buy that closed at or under the
 * stop, else today's price when it is the week's close.
 */
function stopHit(input: CheckInput, stop: number): { price: number; weekOf?: string } | null {
  const daily = DEFAULT_ENGINE_PARAMS.verdict.stopBasis === 'daily';
  const week = daily ? undefined : input.weekCloses?.find((w) => w.close > 0 && w.close <= stop);
  if (week) {return { price: week.close, weekOf: week.date };}
  const todayCounts = daily || input.weekClose !== false;
  return todayCounts && input.price <= stop ? { price: input.price } : null;
}

export function checkPosition(input: CheckInput, rules: UserRules = DEFAULT_USER_RULES): CheckResult {
  const { position: pos, price, fairValue, verdict, alreadyFired } = input;
  const alerts: CheckAlert[] = [];
  const fresh = (t: CheckAlertType) => !alreadyFired.has(t);
  const peakPrice = Math.max(pos.peakPrice, price);

  if (pos.sharesHeld > 0 && price > 0) {
    const stop = pos.buyPrice * (1 - rules.stopLossPct);
    const hit = fresh('stop-loss') ? stopHit(input, stop) : null;
    if (hit) {
      alerts.push({ type: 'stop-loss', price: hit.price, level: stop, shares: pos.sharesHeld, ...(hit.weekOf ? { weekOf: hit.weekOf } : {}) });
    }

    if (fairValue !== null && fairValue > 0) {
      const tp = rules.takeProfit;
      if (price >= fairValue && fresh('take-profit-1')) {
        alerts.push({ type: 'take-profit-1', price, level: fairValue, shares: Math.min(pos.sharesHeld, Math.floor(pos.sharesBought * tp.firstShare)) });
      }
      const level2 = fairValue * (1 + tp.secondStepAbove);
      if (price >= level2 && fresh('take-profit-2')) {
        const shares = Math.floor(pos.sharesBought * (1 - tp.firstShare) * tp.secondShareOfRest);
        alerts.push({ type: 'take-profit-2', price, level: level2, shares: Math.min(pos.sharesHeld, shares) });
      }
    }

    // The trailing stop guards the last part: armed once take-profit 2 has been reached
    const armed = alreadyFired.has('take-profit-2') || alerts.some((a) => a.type === 'take-profit-2');
    const trail = peakPrice * (1 - rules.trailingStopPct);
    if (armed && price <= trail && fresh('trailing-stop')) {
      alerts.push({ type: 'trailing-stop', price, level: trail, shares: pos.sharesHeld });
    }
  }

  if (verdict !== null && pos.lastVerdict !== null && verdict !== pos.lastVerdict) {
    alerts.push({ type: 'verdict-change', price, level: null, shares: null, fromVerdict: pos.lastVerdict, toVerdict: verdict });
  }

  return { peakPrice, lastVerdict: verdict ?? pos.lastVerdict, alerts };
}

/** The levels the check uses today, for display (null when not applicable). */
export interface PositionLevels {
  stopLoss: number;
  /** null without a fair value */
  takeProfit1: number | null;
  takeProfit2: number | null;
  /** null until take-profit 2 has been reached (the trailing stop guards the last part) */
  trailingStop: number | null;
}

export function positionLevels(
  pos: Pick<PositionState, 'buyPrice' | 'peakPrice'>,
  fairValue: number | null,
  alreadyFired: ReadonlySet<CheckAlertType>,
  rules: UserRules = DEFAULT_USER_RULES
): PositionLevels {
  const fv = fairValue !== null && fairValue > 0 ? fairValue : null;
  return {
    stopLoss: pos.buyPrice * (1 - rules.stopLossPct),
    takeProfit1: fv,
    takeProfit2: fv === null ? null : fv * (1 + rules.takeProfit.secondStepAbove),
    trailingStop: alreadyFired.has('take-profit-2') ? pos.peakPrice * (1 - rules.trailingStopPct) : null,
  };
}
