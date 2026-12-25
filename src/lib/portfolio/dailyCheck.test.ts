import { describe, it, expect } from 'vitest';
import { checkPosition, positionLevels, DEFAULT_USER_RULES, type CheckAlertType, type PositionState } from './dailyCheck';

const pos = (over: Partial<PositionState> = {}): PositionState => ({
  buyPrice: 1000,
  sharesBought: 400,
  sharesHeld: 400,
  peakPrice: 1000,
  lastVerdict: 'BUY',
  ...over,
});
const none = new Set<CheckAlertType>();
const types = (r: ReturnType<typeof checkPosition>) => r.alerts.map((a) => a.type);

describe('checkPosition', () => {
  it('defaults match the verdict card: −20% stop, 25% at fair value, half the rest at +10%', () => {
    expect(DEFAULT_USER_RULES.stopLossPct).toBe(0.2);
    expect(DEFAULT_USER_RULES.takeProfit).toEqual({ firstShare: 0.25, secondStepAbove: 0.1, secondShareOfRest: 0.5 });
    expect(DEFAULT_USER_RULES.trailingStopPct).toBe(0.1);
  });

  it('no alert inside the levels; peak follows the price', () => {
    const r = checkPosition({ position: pos(), price: 1100, fairValue: 1500, verdict: 'BUY', alreadyFired: none });
    expect(r.alerts).toEqual([]);
    expect(r.peakPrice).toBe(1100);
  });

  it('stop-loss at 20% under the buy price, covering all shares held', () => {
    const r = checkPosition({ position: pos(), price: 800, fairValue: 1500, verdict: 'BUY', alreadyFired: none });
    expect(r.alerts).toEqual([{ type: 'stop-loss', price: 800, level: 800, shares: 400 }]);
    expect(checkPosition({ position: pos(), price: 801, fairValue: 1500, verdict: 'BUY', alreadyFired: none }).alerts).toEqual([]);
  });

  it("weekly basis: the stop counts only on the week's close", () => {
    expect(checkPosition({ position: pos(), price: 700, fairValue: 1500, verdict: 'BUY', alreadyFired: none, weekClose: false }).alerts).toEqual([]);
    expect(types(checkPosition({ position: pos(), price: 700, fairValue: 1500, verdict: 'BUY', alreadyFired: none, weekClose: true }))).toEqual(['stop-loss']);
  });

  it('weekly basis: a finished week that closed under the stop counts at any later check, once', () => {
    const weeks = [{ date: '2026-12-04', close: 900 }, { date: '2026-12-11', close: 790 }, { date: '2026-12-18', close: 760 }];
    const midweek = { position: pos(), price: 950, fairValue: 1500, verdict: 'BUY' as const, weekClose: false, weekCloses: weeks };
    expect(checkPosition({ ...midweek, alreadyFired: none }).alerts).toEqual([
      { type: 'stop-loss', price: 790, level: 800, shares: 400, weekOf: '2026-12-11' },
    ]);
    expect(checkPosition({ ...midweek, alreadyFired: new Set<CheckAlertType>(['stop-loss']) }).alerts).toEqual([]);
    expect(checkPosition({ ...midweek, weekCloses: [{ date: '2026-12-04', close: 900 }], alreadyFired: none }).alerts).toEqual([]);
    // On a week close with no earlier week under the stop: today's price, as before
    expect(checkPosition({ ...midweek, price: 780, weekClose: true, weekCloses: [], alreadyFired: none }).alerts).toEqual([
      { type: 'stop-loss', price: 780, level: 800, shares: 400 },
    ]);
  });

  it('take-profit 1 at fair value: 25% of the shares bought', () => {
    const r = checkPosition({ position: pos(), price: 1500, fairValue: 1500, verdict: 'WAIT', alreadyFired: none });
    expect(r.alerts[0]).toEqual({ type: 'take-profit-1', price: 1500, level: 1500, shares: 100 });
  });

  it('take-profit 2 at fair value + 10%: half of the rest; both can fire on one day', () => {
    const r = checkPosition({ position: pos(), price: 1700, fairValue: 1500, verdict: 'BUY', alreadyFired: none });
    expect(types(r)).toEqual(['take-profit-1', 'take-profit-2']);
    expect(r.alerts[1]!.level).toBeCloseTo(1650);
    expect(r.alerts[1]!.shares).toBe(150);
  });

  it('once-per-position alerts do not repeat', () => {
    const fired = new Set<CheckAlertType>(['take-profit-1', 'stop-loss']);
    expect(checkPosition({ position: pos(), price: 1500, fairValue: 1500, verdict: 'BUY', alreadyFired: fired }).alerts).toEqual([]);
    expect(checkPosition({ position: pos(), price: 800, fairValue: 1500, verdict: 'BUY', alreadyFired: fired }).alerts).toEqual([]);
  });

  it('no take-profit without a fair value', () => {
    expect(checkPosition({ position: pos(), price: 5000, fairValue: null, verdict: 'BUY', alreadyFired: none }).alerts).toEqual([]);
  });

  it('trailing stop only after take-profit 2: 10% under the peak, on the shares left', () => {
    const p = pos({ sharesHeld: 150, peakPrice: 2000 });
    expect(checkPosition({ position: p, price: 1800, fairValue: 1700, verdict: 'BUY', alreadyFired: new Set(['take-profit-1']) }).alerts).toEqual([]);
    const r = checkPosition({ position: p, price: 1800, fairValue: 1700, verdict: 'BUY', alreadyFired: new Set(['take-profit-1', 'take-profit-2']) });
    expect(r.alerts).toEqual([{ type: 'trailing-stop', price: 1800, level: 1800, shares: 150 }]);
  });

  it('take-profit shares never exceed the shares held', () => {
    const r = checkPosition({ position: pos({ sharesHeld: 50 }), price: 1700, fairValue: 1500, verdict: 'BUY', alreadyFired: none });
    expect(r.alerts.map((a) => a.shares)).toEqual([50, 50]);
  });

  it('verdict change is reported every time it changes', () => {
    const r = checkPosition({ position: pos(), price: 1000, fairValue: 1500, verdict: 'AVOID', alreadyFired: none });
    expect(r.alerts).toEqual([{ type: 'verdict-change', price: 1000, level: null, shares: null, fromVerdict: 'BUY', toVerdict: 'AVOID' }]);
    expect(r.lastVerdict).toBe('AVOID');
    const first = checkPosition({ position: pos({ lastVerdict: null }), price: 1000, fairValue: 1500, verdict: 'WAIT', alreadyFired: none });
    expect(first.alerts).toEqual([]);
    expect(first.lastVerdict).toBe('WAIT');
  });

  it('closed position: only the verdict is tracked', () => {
    const r = checkPosition({ position: pos({ sharesHeld: 0 }), price: 500, fairValue: 1500, verdict: 'BUY', alreadyFired: none });
    expect(r.alerts).toEqual([]);
  });
});

describe('positionLevels', () => {
  it('stop from the buy price, take-profits from the fair value, trailing only once armed', () => {
    const p = { buyPrice: 1000, peakPrice: 2000 };
    expect(positionLevels(p, 1500, new Set())).toEqual({ stopLoss: 800, takeProfit1: 1500, takeProfit2: 1650.0000000000002, trailingStop: null });
    expect(positionLevels(p, null, new Set(['take-profit-1', 'take-profit-2']))).toEqual({ stopLoss: 800, takeProfit1: null, takeProfit2: null, trailingStop: 1800 });
  });
});
