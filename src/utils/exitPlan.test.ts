import { describe, expect, it } from 'vitest';
import { exitPlanApplies } from './exitPlan';

describe('exitPlanApplies (CALCULATIONS §6.5a)', () => {
  it('fits a buy only while the price is under take-profit 1', () => {
    expect(exitPlanApplies({ takeProfit1: 5430 }, 3368)).toBe(true);
    expect(exitPlanApplies({ takeProfit1: 5430 }, 5429.99)).toBe(true);
  });

  it('does not once the price is at or over take-profit 1 (ENEOS: 1,264 over a fair value of 1,127)', () => {
    expect(exitPlanApplies({ takeProfit1: 5430 }, 5430)).toBe(false);
    expect(exitPlanApplies({ takeProfit1: 1127.13 }, 1264)).toBe(false);
  });
});
