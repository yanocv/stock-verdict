// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { fromPgClient, poolConfig } from './client';

describe('poolConfig', () => {
  it("takes Neon's string as pasted: full certificate check kept, channel binding passed as an option", () => {
    const c = poolConfig('postgresql://u:p%40ss@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require');
    expect(c.connectionString).toBe('postgresql://u:p%40ss@ep-x-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full');
    expect(c.enableChannelBinding).toBe(true);
  });

  it('leaves the local Docker address alone', () => {
    const c = poolConfig('postgres://kabucheck:kabucheck@localhost:5433/kabucheck');
    expect(c.connectionString).toBe('postgres://kabucheck:kabucheck@localhost:5433/kabucheck');
    expect(c.enableChannelBinding).toBe(false);
    expect(c).toMatchObject({ max: 5, connectionTimeoutMillis: 10_000 });
    expect(c).not.toHaveProperty('query_timeout');
  });

  it("gives the app's queries a time limit (pg's own, so it works behind Neon's pooler)", () => {
    expect(poolConfig('postgres://kabucheck:kabucheck@localhost:5433/kabucheck', { queryTimeoutMs: 30_000 })).toMatchObject({ query_timeout: 30_000 });
  });
});

describe('transactions on one connection', () => {
  const connection = (fail: Partial<Record<'COMMIT' | 'ROLLBACK', Error>>) => {
    const sent: string[] = [];
    return {
      sent,
      async query(sql: string) {
        sent.push(sql);
        const err = fail[sql as 'COMMIT' | 'ROLLBACK'];
        if (err) {throw err;}
        return { rows: [] };
      },
    };
  };

  it('rolls back on an error and throws that error', async () => {
    const c = connection({});
    const broken: Error[] = [];
    await expect(fromPgClient(c, async () => {}, (e) => broken.push(e)).transaction(async (tx) => {
      await tx.query('INSERT 1');
      throw new Error('first');
    })).rejects.toThrow('first');
    expect(c.sent).toEqual(['BEGIN', 'INSERT 1', 'ROLLBACK']);
    expect(broken).toEqual([]);
  });

  it('a ROLLBACK that fails marks the connection broken; the first error is still the one thrown', async () => {
    const c = connection({ COMMIT: new Error('connection lost'), ROLLBACK: new Error('no connection') });
    const broken: Error[] = [];
    await expect(fromPgClient(c, async () => {}, (e) => broken.push(e)).transaction(async () => 1)).rejects.toThrow('connection lost');
    expect(broken.map((e) => e.message)).toEqual(['no connection']);
  });
});
