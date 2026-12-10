import { describe, it, expect } from 'vitest';
import { evaluateCohort, type Bar } from './evaluate';
import { formatTrackRecord } from './report';

const days = (from: string, n: number, price: (i: number) => number): Bar[] =>
  Array.from({ length: n }, (_, i) => ({ date: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10), close: price(i) }));

describe('formatTrackRecord', () => {
  it('empty: says how to start', () => {
    expect(formatTrackRecord([], 'now')).toContain('npm run cohort');
  });

  it('shows the summary as preliminary and marks a pilot as not counted', () => {
    const bench = days('2026-12-10', 30, () => 400);
    const r = evaluateCohort(
      { id: 1, month: '2026-12', runAt: '2026-12-10T01:00:00Z', pilot: true, engineVersionId: 3, tickers: ['4751.T'] },
      { '4751.T': days('2026-12-10', 30, (i) => 1300 + i) },
      bench
    );
    const md = formatTrackRecord([r], 'now');
    expect(md).toContain('**Preliminary.**');
    expect(md).toContain('pilot, not counted');
    expect(md).toContain('Counted cohorts: 0');
    expect(md).toContain('4751.T');
  });
});
