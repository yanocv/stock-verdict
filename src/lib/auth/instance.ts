import 'server-only';
import { ACCOUNTS_ENABLED } from '@/lib/localFeatures';
import { getDb } from '@/lib/db/instances';
import { APP_QUERY_TIMEOUT_MS, poolConfig } from '@/lib/db/client';
import { createAuth, type Auth } from './auth';
import { logMailer } from './mail';
import { authSettings } from './settings';

let auth: Promise<Auth | null> | undefined;

/**
 * The app's sign-in, opened on first use: null when accounts are off
 * (`ACCOUNTS_ENABLED`, the live site for now), there is no database, or, in
 * production, BETTER_AUTH_SECRET or an https BETTER_AUTH_URL is missing
 * (`authSettings`). The shared database is opened first, so the account
 * tables exist; Better Auth gets its own small pool on the same DATABASE_URL.
 */
export function getAuth(): Promise<Auth | null> {
  auth ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!ACCOUNTS_ENABLED || !url) {return null;}
    const settings = authSettings(process.env, process.env.NODE_ENV === 'production');
    if (!settings) {
      console.error('[auth] sign-in stays off: set BETTER_AUTH_SECRET (32+ characters) and an https:// BETTER_AUTH_URL');
      return null;
    }
    if (!(await getDb())) {return null;}
    const { Pool } = await import('pg');
    const pool = new Pool({ ...poolConfig(url, { queryTimeoutMs: APP_QUERY_TIMEOUT_MS }), max: 3 });
    pool.on('error', (err) => console.error('[auth] idle connection closed:', err.message));
    const google = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
      : null;
    return createAuth({ database: pool, mailer: logMailer, ...settings, google });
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
