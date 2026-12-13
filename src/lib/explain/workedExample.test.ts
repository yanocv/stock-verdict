// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEMO_TICKERS, readSavedStock } from '@/lib/demo/savedData';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { buildWorkedExample, explainedRules, gatesMatchVerdict } from './workedExample';

describe('buildWorkedExample', () => {
  it('reads the saved check of 7011 (the page example)', async () => {
    const saved = await readSavedStock('7011.T');
    expect(saved).not.toBeNull();
    const w = buildWorkedExample(saved!.analysis);
    expect(w.ticker).toBe('7011.T');
    expect(w.closeDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Weights from the params, in the order of the formula
    expect(w.scores.map((s) => s.weight)).toEqual([0.35, 0.2, 0.2, 0.12, 0.07, 0.06]);
    // Margin of safety from the fair value and price
    expect(w.marginOfSafety).toBeCloseTo((w.fairValue! - w.price) / w.fairValue!, 10);
    // Exit levels: TP2 = fair × 1.10, stop = price × 0.80
    expect(w.exit!.takeProfit2).toBeCloseTo(w.fairValue! * 1.1, 6);
    expect(w.exit!.stopLoss).toBeCloseTo(w.price * 0.8, 6);
    // Buy Below = fair × (0.75 − market caution − uncertainty)
    expect(w.buyBelow!).toBeCloseTo(w.fairValue! * (0.75 - w.marketCaution - w.uncertainty), 6);
    // Confidence: 50 + 15 × distance − 5 × missing − 10 × warnings, within 20–95
    const c = DEFAULT_ENGINE_PARAMS.confidence;
    const expected = Math.round(Math.max(c.floor, Math.min(c.base + w.distance * c.perScorePoint, c.max) - w.missing * c.missingInputPenalty - w.warnings * 10));
    expect(w.confidence).toBe(expected);
  });

  it.each(DEMO_TICKERS)('gates agree with the saved verdict of %s', async (ticker) => {
    const saved = await readSavedStock(ticker);
    expect(saved).not.toBeNull();
    const w = buildWorkedExample(saved!.analysis);
    expect(gatesMatchVerdict(w)).toBe(true);
    expect(w.gates).toHaveLength(7);
  });
});

describe('gatesMatchVerdict', () => {
  const base = { quality: 7, gates: [{ key: 'quality' as const, passed: true }] };
  it('BUY only when every gate passes', () => {
    expect(gatesMatchVerdict({ ...base, recommendation: 'BUY' } as never)).toBe(true);
    expect(gatesMatchVerdict({ ...base, recommendation: 'WAIT' } as never)).toBe(false);
  });
  it('AVOID or WAIT when a gate fails, AVOID only under the quality line', () => {
    const failed = { ...base, gates: [{ key: 'valuation' as const, passed: false }] };
    expect(gatesMatchVerdict({ ...failed, recommendation: 'WAIT' } as never)).toBe(true);
    expect(gatesMatchVerdict({ ...failed, quality: 2, recommendation: 'WAIT' } as never)).toBe(false);
  });
});

describe('explainedRules', () => {
  it('quotes the engine params', () => {
    const r = explainedRules();
    expect(r.gates).toEqual(DEFAULT_ENGINE_PARAMS.verdict.gates);
    expect(r.weights.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(1, 10);
    expect(r.correctionTolerance).toBe(0.01);
    expect(r.userRules.trailingStopPct).toBe(0.1);
  });
});
