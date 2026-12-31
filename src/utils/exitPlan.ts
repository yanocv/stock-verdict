import type { ExitLevels } from '@/types';

/**
 * Whether the exit plan fits a buy at today's price (CALCULATIONS §6.5a): only
 * while the price is under take-profit 1 (the fair value). At or over it both
 * take-profit steps sit at or under the buy price, so the stock check and the
 * worked example show a note instead (display only; the levels are unchanged).
 */
export function exitPlanApplies(levels: Pick<ExitLevels, 'takeProfit1'>, price: number): boolean {
  return price < levels.takeProfit1;
}
