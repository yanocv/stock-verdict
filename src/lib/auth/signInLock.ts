import { num, type Db } from '@/lib/db/client';

/**
 * The log-in lock (01 Requirements §6, CALCULATIONS §14): 5 wrong passwords in
 * 15 minutes lock the address for 15 minutes. Counted per address in the
 * database, so every server instance sees the same count, and for an address
 * without an account too, so the lock can't tell anyone which addresses have
 * one.
 */
export const SIGN_IN_LOCK = {
  maxFailures: 5,
  windowMs: 15 * 60_000,
  lockMs: 15 * 60_000,
} as const;

/** Any fixed number (next to the schema's 52_310_001 and the daily check's 52_310_002) */
const SIGN_IN_LOCK_KEY = 52_310_003;

export interface SignInLock {
  /** When the address's lock ends (milliseconds since 1970), or null when it isn't locked */
  lockedUntil(email: string): Promise<number | null>;
  /** Counts a wrong password; when this one locks the address, returns when the lock ends, else null */
  recordFailure(email: string): Promise<number | null>;
  /** Forgets the address's wrong passwords and lock: after a right password, or when the account is deleted */
  clear(email: string): Promise<void>;
}

/** The address as the lock stores it: Better Auth compares addresses in lower case */
export const lockKey = (email: string): string => email.trim().toLowerCase();

export function createSignInLock(db: Db, now: () => number = Date.now): SignInLock {
  return {
    async lockedUntil(email) {
      const [row] = await db.query<{ locked_until: unknown }>(
        'SELECT locked_until FROM sign_in_locks WHERE email = $1 AND locked_until > $2',
        [lockKey(email), now()]
      );
      return row ? num(row.locked_until) : null;
    },
    async recordFailure(email) {
      const key = lockKey(email);
      const at = now();
      return db.transaction(async (tx) => {
        // Held until this transaction ends: wrong passwords, for any address, are counted one
        // at a time (they are few), so two at once can't both miss the 5th, and the clean-up
        // below never meets another
        await tx.query('SELECT pg_advisory_xact_lock($1::bigint)', [SIGN_IN_LOCK_KEY]);
        // Wrong passwords older than the window no longer count, and ended locks are gone (every address)
        await tx.query('DELETE FROM sign_in_failures WHERE failed_at <= $1', [at - SIGN_IN_LOCK.windowMs]);
        await tx.query('DELETE FROM sign_in_locks WHERE locked_until <= $1', [at]);
        await tx.query('INSERT INTO sign_in_failures (email, failed_at) VALUES ($1, $2)', [key, at]);
        const [row] = await tx.query<{ n: unknown }>('SELECT COUNT(*) AS n FROM sign_in_failures WHERE email = $1', [key]);
        if (num(row?.n) < SIGN_IN_LOCK.maxFailures) {return null;}
        const until = at + SIGN_IN_LOCK.lockMs;
        await tx.query(
          `INSERT INTO sign_in_locks (email, locked_until) VALUES ($1, $2)
           ON CONFLICT (email) DO UPDATE SET locked_until = EXCLUDED.locked_until`,
          [key, until]
        );
        // The count starts again once the lock has ended
        await tx.query('DELETE FROM sign_in_failures WHERE email = $1', [key]);
        return until;
      });
    },
    async clear(email) {
      const key = lockKey(email);
      await db.query('DELETE FROM sign_in_failures WHERE email = $1', [key]);
      await db.query('DELETE FROM sign_in_locks WHERE email = $1', [key]);
    },
  };
}
