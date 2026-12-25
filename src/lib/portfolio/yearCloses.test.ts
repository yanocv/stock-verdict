// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { closesOnce } from './yearCloses';

describe('closesOnce', () => {
  it('fetches each ticker once per request, so the check and the page share the closes', async () => {
    const asked: string[] = [];
    const closes = closesOnce(async (t) => {
      asked.push(t);
      return [{ date: '2026-12-11', close: 100 }];
    });
    const [a, b] = await Promise.all([closes('7203.T'), closes('7203.T')]);
    await closes('AAPL');
    expect(asked).toEqual(['7203.T', 'AAPL']);
    expect(a).toBe(b);
  });

  it('a failed fetch reads as no closes', async () => {
    const closes = closesOnce(async () => {
      throw new Error('Yahoo down');
    });
    await expect(closes('7203.T')).resolves.toBeNull();
  });
});
