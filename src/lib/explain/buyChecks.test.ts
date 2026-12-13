import { describe, expect, it } from 'vitest';
import { buyCheckFacts, buyChecks } from './buyChecks';

const base = {
  decisionPrice: { price: 100, date: '2026-12-11', live: false },
  durability: null,
  verdict: {
    fairValue: 200,
    suggestedBuyPrice: 140,
    quality: 6,
    rewardToRisk: 5,
    dataWarnings: [],
    scores: { overall: 7, financials: 6, health: 6, valuation: 9, technical: 5, macro: 5, news: 5 },
  },
} as never;

describe('buyChecks', () => {
  it('passes every check for a cheap, sound stock', () => {
    expect(buyChecks(buyCheckFacts(base)).every((g) => g.passed)).toBe(true);
  });
  it('counts a record that was not judged as passed, a failed one as failed', () => {
    const judged = { ...(base as object), durability: { passes: false, lossYears: 2, judgedYears: 5 } } as never;
    expect(buyChecks(buyCheckFacts(base)).find((g) => g.key === 'durability')!.passed).toBe(true);
    expect(buyChecks(buyCheckFacts(judged)).find((g) => g.key === 'durability')!.passed).toBe(false);
  });
  it('fails the fair-value checks when there is no fair value', () => {
    const none = { ...(base as object), verdict: { ...(base as { verdict: object }).verdict, fairValue: null, rewardToRisk: null } } as never;
    const g = buyChecks(buyCheckFacts(none));
    expect(g.filter((x) => !x.passed).map((x) => x.key)).toEqual(['fairValue', 'rewardToRisk', 'buyBelow']);
  });
});
