import 'server-only';
import { ACCOUNTS_ENABLED } from '@/lib/localFeatures';
import { getDb } from '@/lib/db/instances';
import { poolConfig } from '@/lib/db/client';
import { createAuth, type Auth } from './auth';
import { logMailer } from './mail';

/** Signs local session cookies when BETTER_AUTH_SECRET isn't set; never used on the live site */
const LOCAL_SECRET = 'kabucheck-local-development-secret-not-for-production';

let auth: Promise<Auth | null> | undefined;

/**
 * The app's sign-in, opened on first use: null when accounts are off
 * (`ACCOUNTS_ENABLED`, the live site for now) or there is no database. The
 * shared database is opened first, so the account tables exist; Better Auth
 * gets its own small pool on the same DATABASE_URL.
 */
export function getAuth(): Promise<Auth | null> {
  auth ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!ACCOUNTS_ENABLED || !url || !(await getDb())) {return null;}
    const { Pool } = await import('pg');
    const pool = new Pool({ ...poolConfig(url), max: 3 });
    pool.on('error', (err) => console.error('[auth] idle connection closed:', err.message));
    const secret = process.env.BETTER_AUTH_SECRET ?? LOCAL_SECRET;
    const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
      : null;
    return createAuth({ database: pool, mailer: logMailer, secret, baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000', google });
  })().catch((err: unknown) => {
    console.error('[auth] sign-in unavailable:', err);
    auth = undefined;
    return null;
  });
  return auth;
}

/**
 * The signed-in member's id from the request's session cookie, or null (not
 * signed in, accounts off, or the session can't be read).
 */
export async function currentUserId(headers: Headers): Promise<string | null> {
  const a = await getAuth();
  if (!a) {return null;}
  try {
    return (await a.api.getSession({ headers }))?.user.id ?? null;
  } catch (err) {
    console.error('[auth] session unreadable:', err);
    return null;
  }
}
