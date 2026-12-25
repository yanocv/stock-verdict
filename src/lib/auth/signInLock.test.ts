// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createSignInLock, lockKey, SIGN_IN_LOCK } from './signInLock';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDb, resetTestDb } from '@/lib/db/testDb';

const EMAIL = 'hana@example.com';
const MINUTE = 60_000;
const START = Date.UTC(2027, 0, 4, 9, 0);

describe('log-in lock', () => {
  let db: Db;
  let clock: number;
  const lock = () => createSignInLock(db, () => clock);
  /** Wrong passwords one minute apart; what the last one returned */
  const fail = async (times: number, email = EMAIL) => {
    let last: number | null = null;
    for (let i = 0; i < times; i++) {
      last = await lock().recordFailure(email);
      clock += MINUTE;
    }
    return last;
  };

  beforeAll(async () => {
    db = await openTestDb();
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
    clock = START;
  }, DB_HOOK_TIMEOUT);

  it('4 wrong passwords lock nothing; the 5th locks the address for 15 minutes', async () => {
    expect(await fail(SIGN_IN_LOCK.maxFailures - 1)).toBeNull();
    expect(await lock().lockedUntil(EMAIL)).toBeNull();
    const at = clock;
    const until = await lock().recordFailure(EMAIL);
    expect(until).toBe(at + SIGN_IN_LOCK.lockMs);
    expect(await lock().lockedUntil(EMAIL)).toBe(until);
    clock = until! - 1;
    expect(await lock().lockedUntil(EMAIL)).toBe(until);
    clock = until!;
    expect(await lock().lockedUntil(EMAIL)).toBeNull();
  });

  it('only wrong passwords in the last 15 minutes count', async () => {
    await fail(SIGN_IN_LOCK.maxFailures - 1); // at 0, 1, 2 and 3 minutes
    clock = START + SIGN_IN_LOCK.windowMs; // the one at 0 minutes no longer counts
    expect(await lock().recordFailure(EMAIL)).toBeNull();
    expect(await lock().recordFailure(EMAIL)).not.toBeNull();
  });

  it('the count starts again once the lock ends', async () => {
    await fail(SIGN_IN_LOCK.maxFailures);
    clock += SIGN_IN_LOCK.lockMs;
    expect(await lock().lockedUntil(EMAIL)).toBeNull();
    expect(await fail(SIGN_IN_LOCK.maxFailures - 1)).toBeNull();
    expect(await lock().lockedUntil(EMAIL)).toBeNull();
  });

  it('a right password (clear) forgets the count and the lock', async () => {
    await fail(SIGN_IN_LOCK.maxFailures - 1);
    await lock().clear(EMAIL);
    expect(await fail(SIGN_IN_LOCK.maxFailures - 1)).toBeNull();
    await fail(1);
    expect(await lock().lockedUntil(EMAIL)).not.toBeNull();
    await lock().clear(EMAIL.toUpperCase());
    expect(await lock().lockedUntil(EMAIL)).toBeNull();
  });

  it('one count per address, whatever its case; other addresses are untouched', async () => {
    expect(lockKey('  Hana@Example.COM ')).toBe(EMAIL);
    await fail(2, EMAIL);
    await fail(2, 'HANA@example.com');
    await fail(4, 'other@example.com');
    expect(await fail(1, ' Hana@Example.com')).not.toBeNull();
    expect(await lock().lockedUntil(EMAIL)).not.toBeNull();
    expect(await lock().lockedUntil('other@example.com')).toBeNull();
    expect(await db.query('SELECT DISTINCT email FROM sign_in_locks')).toEqual([{ email: EMAIL }]);
  });

  it('wrong passwords sent at the same moment are counted one at a time: every 5th locks', async () => {
    const results = await Promise.all(Array.from({ length: 2 * SIGN_IN_LOCK.maxFailures }, () => lock().recordFailure(EMAIL)));
    expect(results.filter((r) => r !== null)).toHaveLength(2);
    expect(await lock().lockedUntil(EMAIL)).toBe(START + SIGN_IN_LOCK.lockMs);
  });

  it('keeps the tables small: old wrong passwords and ended locks of every address go', async () => {
    await fail(2, 'old@example.com');
    await fail(SIGN_IN_LOCK.maxFailures, 'locked@example.com');
    clock += SIGN_IN_LOCK.windowMs + SIGN_IN_LOCK.lockMs;
    await fail(1);
    expect(await db.query('SELECT email FROM sign_in_failures')).toEqual([{ email: EMAIL }]);
    expect(await db.query('SELECT email FROM sign_in_locks')).toEqual([]);
  });
});
