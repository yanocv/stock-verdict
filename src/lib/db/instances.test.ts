// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import type { Db } from './client';
import { createDbGetter, DB_RETRY_MS } from './instances';

const fakeDb = (): Db => ({
  query: async () => [],
  exec: async () => {},
  transaction: async (fn) => fn(fakeDb()),
  close: async () => {},
});

describe('createDbGetter (shared connection)', () => {
  it('opens once and shares the connection', async () => {
    const open = vi.fn(async () => fakeDb());
    const g = createDbGetter(open, () => 'postgres://x');
    const [a, b] = await Promise.all([g.get(), g.get()]);
    expect(a).toBe(b);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('no DATABASE_URL: no database, nothing opened', async () => {
    const open = vi.fn(async () => fakeDb());
    expect(await createDbGetter(open, () => undefined).get()).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it('after a failure: null at once for 30 s, then tries again', async () => {
    let t = 0;
    const open = vi.fn().mockRejectedValueOnce(new Error('connect ECONNREFUSED')).mockResolvedValue(fakeDb());
    const g = createDbGetter(open, () => 'postgres://x', () => t);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await g.get()).toBeNull();
    t = DB_RETRY_MS - 1;
    expect(await g.get()).toBeNull();
    expect(open).toHaveBeenCalledTimes(1);

    t = DB_RETRY_MS;
    expect(await g.get()).not.toBeNull();
    expect(open).toHaveBeenCalledTimes(2);
    errors.mockRestore();
  });
});
