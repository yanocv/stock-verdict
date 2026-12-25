// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { poolConfig } from './client';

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
  });
});
