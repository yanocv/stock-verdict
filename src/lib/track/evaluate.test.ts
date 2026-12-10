import { describe, it, expect } from 'vitest';
import { addMonths, evaluateCohort, summarize, tokyoDate, TRACK_RULES, type Bar, type CohortInput, type CohortResult } from './evaluate';

/** Weekday bars from `from` for `days` calendar days; price(i) by trading-day index. */
function bars(from: string, days: number, price: (i: number) => number): Bar[] {
  const out: Bar[] = [];
  let i = 0;
  for (let d = 0; d < days; d++) {
    const date = new Date(Date.parse(from) + d * 86_400_000);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) {continue;}
    out.push({ date: date.toISOString().slice(0, 10), close: price(i++) });
  }
  return out;
}
const flat = (v: number) => () => v;
const c = TRACK_RULES.costPerSide;
const net = (gross: number) => ((1 + gross) * (1 - c)) / (1 + c) - 1;

const cohort = (over: Partial<CohortInput> = {}): CohortInput => ({
  id: 1, month: '2027-01', runAt: '2027-01-04T07:00:00Z', pilot: false, engineVersionId: 1, tickers: ['A.T'], ...over,
});

describe('dates', () => {
  it('Tokyo date and month arithmetic', () => {
    expect(tokyoDate('2027-01-04T16:00:00Z')).toBe('2027-01-05');
    expect(addMonths('2027-01-05', 6)).toBe('2027-07-05');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
  });
});

describe('evaluateCohort', () => {
  const bench = bars('2027-01-04', 420, (i) => 100 + i * 0.05);

  it('enters at the next trading day close after the run; on schedule on the first trading day', () => {
    const r = evaluateCohort(cohort(), { 'A.T': bars('2027-01-04', 420, flat(1000)) }, bench);
    expect(r.entryDate).toBe('2027-01-05');
    expect(r.onSchedule).toBe(true);
    expect(evaluateCohort(cohort({ runAt: '2027-01-06T07:00:00Z' }), {}, bench).onSchedule).toBe(false);
  });

  it('holds 6 and 12 months; returns net of 0.1% costs each side; excess vs TOPIX', () => {
    // A doubles in a straight line over the first 300 trading days, then flat
    const a = bars('2027-01-04', 420, (i) => (i <= 300 ? 1000 + (1000 * i) / 300 : 2000));
    const r = evaluateCohort(cohort(), { 'A.T': a }, bench);
    const h12 = r.horizons.find((h) => h.months === 12)!;
    expect(h12.status).toBe('complete');
    expect(h12.endDate).toBe('2028-01-05');
    const entry = a.find((b) => b.date === '2027-01-05')!.close;
    const exit = a.find((b) => b.date === '2028-01-05')!.close;
    expect(h12.basket).toBeCloseTo(net(exit / entry - 1), 10);
    expect(h12.excess).toBeCloseTo(h12.basket! - h12.benchmark!, 10);
    expect(h12.stocks[0]!.exitReason).toBe('held');
  });

  it('−15% stop: sold at the first close under it, then cash; no-stop view kept', () => {
    // Falls to 800 on day 10, recovers to 1500 later
    const a = bars('2027-01-04', 420, (i) => (i < 10 ? 1000 : i < 50 ? 800 : 1500));
    const h6 = evaluateCohort(cohort(), { 'A.T': a }, bench).horizons[0]!;
    expect(h6.stocks[0]!.exitReason).toBe('stop');
    expect(h6.basket).toBeCloseTo(net(-0.2), 10);
    expect(h6.basketNoStop).toBeCloseTo(net(0.5), 10);
    expect(h6.maxDrawdown).toBeCloseTo(0.2, 10);
  });

  it('delisted: counted at the last traded price, never dropped', () => {
    const a = bars('2027-01-04', 60, flat(1000)).map((b, i, all) => (i === all.length - 1 ? { ...b, close: 1300 } : b));
    const h6 = evaluateCohort(cohort(), { 'A.T': a }, bench).horizons[0]!;
    expect(h6.stocks[0]!.exitReason).toBe('delisted');
    expect(h6.basket).toBeCloseTo(net(0.3), 10);
  });

  it('in progress before the period ends; equal weight across stocks', () => {
    const short = bars('2027-01-04', 100, (i) => 100 + i * 0.05);
    const r = evaluateCohort(
      cohort({ tickers: ['A.T', 'B.T'] }),
      { 'A.T': bars('2027-01-04', 100, flat(1000)), 'B.T': bars('2027-01-04', 100, (i) => (i < 5 ? 1000 : 1100)) },
      short
    );
    const h6 = r.horizons[0]!;
    expect(h6.status).toBe('in-progress');
    expect(h6.basket).toBeCloseTo((net(0) + net(0.1)) / 2, 10);
  });

  it('not started before the entry close exists', () => {
    const r = evaluateCohort(cohort({ runAt: '2027-01-04T07:00:00Z' }), {}, bars('2027-01-04', 1, flat(100)));
    expect(r.entryDate).toBeNull();
    expect(r.horizons[0]!.status).toBe('not-started');
  });
});

describe('summarize', () => {
  const result = (excess6: number, excess12: number, over: Partial<CohortInput> = {}, onSchedule = true): CohortResult => ({
    cohort: cohort(over),
    onSchedule,
    entryDate: '2027-01-05',
    horizons: [6, 12].map((months) => ({
      months, status: 'complete', endDate: 'x', basket: 0, basketNoStop: 0, benchmark: 0,
      excess: months === 6 ? excess6 : excess12, excessNoStop: 0, maxDrawdown: 0.1, stocks: [],
    })),
  });

  it('pilot and late cohorts do not count; preliminary until 12 cohorts and 30 BUYs', () => {
    const s = summarize([result(0.05, 0.1), result(0.5, 0.5, { pilot: true }), result(0.5, 0.5, {}, false)]);
    expect(s.counted).toBe(1);
    expect(s.horizons[0]!.avgExcess).toBeCloseTo(0.05);
    expect(s.judgement).toBe('preliminary');
  });

  it('works only when the basket beats TOPIX at both 6 and 12 months', () => {
    const many = (e6: number, e12: number) => Array.from({ length: 12 }, () => result(e6, e12, { tickers: ['A', 'B', 'C'] }));
    expect(summarize(many(0.02, 0.03)).judgement).toBe('works');
    expect(summarize(many(0.02, -0.01)).judgement).toBe('does-not-work');
    expect(summarize(many(0.02, 0.03)).horizons[1]!.beatShare).toBe(1);
  });

  it('a run with no BUY is an empty month', () => {
    expect(summarize([result(0, 0, { tickers: [] })]).emptyMonths).toBe(1);
  });
});
