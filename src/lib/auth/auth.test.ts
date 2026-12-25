// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { getMigrations } from 'better-auth/db/migration';
import {
  AUTH_RATE_LIMITS, authOptions, createAuth, MIN_PASSWORD_LENGTH, SESSION_DAYS, type Auth, type AuthConfig,
} from './auth';
import { AUTH_ERRORS, REAUTH_MINUTES } from './guards';
import { memoryMailer } from './mail';
import { SIGN_IN_LOCK } from './signInLock';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDbWithPool, resetTestDb, type TestPool } from '@/lib/db/testDb';

const BASE = 'http://localhost:3000';
const SECRET = 'test-secret-'.padEnd(40, 'x');
const INVITE = 'invite-code-for-tests';
const WRONG = 'wrong password here';
const member = { name: 'Hana', email: 'hana@example.com', password: 'correct horse battery' };

/** The session cookie from a response, as a Cookie header */
const cookieOf = (res: Response) =>
  res.headers.getSetCookie().map((c) => c.split(';')[0] ?? '').filter((c) => c.includes('session_token')).join('; ');

/** A JSON POST over HTTP, as the browser sends it (the hooks and limits apply to these) */
const post = (a: Auth, path: string, body: object, headers: Record<string, string> = {}) =>
  a.handler(new Request(`${BASE}/api/auth${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, ...headers },
    body: JSON.stringify(body),
  }));

/** The error code in a response */
const codeOf = async (res: Response) => ((await res.json()) as { code?: string }).code;

describe('sign-in (Better Auth on our tables)', () => {
  let db: Db;
  let pool: TestPool;
  let mailer: ReturnType<typeof memoryMailer>;
  let auth: Auth;

  const config = (extra: Partial<AuthConfig> = {}): AuthConfig =>
    ({ database: pool, db, mailer, secret: SECRET, baseURL: BASE, signUp: { open: true }, ...extra });

  beforeAll(async () => {
    ({ db, pool } = await openTestDbWithPool());
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
    mailer = memoryMailer();
    auth = createAuth(config());
  }, DB_HOOK_TIMEOUT);

  const signUp = () => auth.api.signUpEmail({ body: member });
  const signIn = (password = member.password, email = member.email) => post(auth, '/sign-in/email', { email, password });
  const open = (url: string) => auth.handler(new Request(url));
  /** Signed up, address confirmed, logged in: the session cookie */
  const loggedIn = async () => {
    await signUp();
    await open(mailer.last('verify-email')!.url);
    return cookieOf(await signIn());
  };
  const rows = (table: string) => db.query(`SELECT * FROM ${table}`);

  it('our schema is exactly what Better Auth expects (no table or column to add)', async () => {
    const plan = await getMigrations(authOptions(config()), { throwOnUnsafe: false });
    expect(plan.toBeCreated).toEqual([]);
    expect(plan.toBeAdded).toEqual([]);
  });

  it('sign-up sends an address check; no login before the address is confirmed', async () => {
    await signUp();
    const users = await db.query<{ email: string; email_verified: boolean; language: string }>('SELECT email, email_verified, language FROM users');
    expect(users).toEqual([{ email: member.email, email_verified: false, language: 'en' }]);
    expect(mailer.last('verify-email')?.to).toBe(member.email);
    expect((await signIn()).status).toBe(403);
  });

  it('the address link confirms it and logs the member in for 30 days', async () => {
    await signUp();
    const res = await open(mailer.last('verify-email')!.url);
    const cookie = cookieOf(res);
    expect(cookie).not.toBe('');
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.email).toBe(member.email);
    expect(session?.user.emailVerified).toBe(true);
    const days = (new Date(session!.session.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(SESSION_DAYS - 0.01);
    expect(days).toBeLessThanOrEqual(SESSION_DAYS);
  });

  it('log in with the right password only; the password is stored hashed', async () => {
    await signUp();
    await open(mailer.last('verify-email')!.url);
    expect((await signIn(WRONG)).status).toBe(401);
    expect((await signIn()).status).toBe(200);
    const [stored] = await db.query<{ password: string }>("SELECT password FROM auth_accounts WHERE provider_id = 'credential'");
    expect(stored!.password).not.toContain(member.password);
  });

  it('rejects a password shorter than the minimum', async () => {
    await expect(auth.api.signUpEmail({ body: { ...member, password: 'x'.repeat(MIN_PASSWORD_LENGTH - 1) } })).rejects.toThrow();
  });

  it('a password reset ends every session of the member, and the log-in lock', async () => {
    const cookie = await loggedIn();
    for (let i = 0; i < SIGN_IN_LOCK.maxFailures; i++) {
      await signIn(WRONG);
    }
    expect((await signIn()).status).toBe(423);
    await auth.api.requestPasswordReset({ body: { email: member.email, redirectTo: `${BASE}/reset-password` } });
    const token = new URL(mailer.last('reset-password')!.url).pathname.split('/').pop()!;
    await auth.api.resetPassword({ body: { token, newPassword: 'a brand new password' } });
    expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    expect((await signIn()).status).toBe(401);
    expect((await signIn('a brand new password')).status).toBe(200);
  });

  it('log out on all devices ends every session of the member', async () => {
    const first = await loggedIn();
    const second = cookieOf(await signIn());
    expect((await post(auth, '/revoke-sessions', {}, { cookie: first })).status).toBe(200);
    for (const cookie of [first, second]) {
      expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    }
    expect(await rows('sessions')).toEqual([]);
  });

  it('deleting a user removes their sessions and login (cascade)', async () => {
    await loggedIn();
    await db.query('DELETE FROM users');
    expect(await rows('sessions')).toEqual([]);
    expect(await rows('auth_accounts')).toEqual([]);
  });

  it('sign-up answers the same for an address that already has an account (no way to test addresses)', async () => {
    const first = await signUp();
    const again = await auth.api.signUpEmail({ body: { ...member, password: 'another password here' } });
    expect(first.token).toBeNull();
    expect(again.token).toBeNull();
    expect(again.user.email).toBe(member.email);
    expect(await rows('users')).toHaveLength(1);
  });

  describe('log-in lock (5 wrong passwords in 15 minutes)', () => {
    const { maxFailures, lockMs } = SIGN_IN_LOCK;

    it('5 wrong passwords lock the address for 15 minutes; meanwhile the right one is refused too', async () => {
      await loggedIn();
      for (let i = 0; i < maxFailures; i++) {
        expect((await signIn(WRONG)).status).toBe(401);
      }
      const locked = await signIn();
      expect(locked.status).toBe(423);
      expect(await codeOf(locked)).toBe(AUTH_ERRORS.ACCOUNT_LOCKED.code);
      const wait = Number(locked.headers.get('retry-after'));
      expect(wait).toBeGreaterThan(lockMs / 1000 - 10);
      expect(wait).toBeLessThanOrEqual(lockMs / 1000);
      expect(cookieOf(locked)).toBe('');
      // Tries during the lock aren't counted, so they don't make it longer
      expect((await signIn(WRONG)).status).toBe(423);
      expect(await rows('sign_in_failures')).toEqual([]);
      // Once the time is up, the right password logs in
      await db.query('UPDATE sign_in_locks SET locked_until = 0');
      expect((await signIn()).status).toBe(200);
    });

    it('an address without an account locks the same way (no way to test addresses)', async () => {
      const statuses: number[] = [];
      for (let i = 0; i <= maxFailures; i++) {
        statuses.push((await signIn('any password here', 'nobody@example.com')).status);
      }
      expect(statuses).toEqual([401, 401, 401, 401, 401, 423]);
    });

    it('counts the address whatever its case; other addresses stay open', async () => {
      await loggedIn();
      for (let i = 0; i < maxFailures; i++) {
        await signIn(WRONG, i % 2 ? member.email.toUpperCase() : member.email);
      }
      expect((await signIn()).status).toBe(423);
      expect((await signIn('any password here', 'other@example.com')).status).toBe(401);
    });

    it('the right password before the 5th starts the count again', async () => {
      await loggedIn();
      for (let i = 1; i < maxFailures; i++) {
        await signIn(WRONG);
      }
      expect((await signIn()).status).toBe(200);
      for (let i = 1; i < maxFailures; i++) {
        expect((await signIn(WRONG)).status).toBe(401);
      }
      expect((await signIn()).status).toBe(200);
    });

    it('a wrong current password when changing the password counts too', async () => {
      const cookie = await loggedIn();
      const change = (currentPassword: string) =>
        post(auth, '/change-password', { currentPassword, newPassword: 'a brand new password' }, { cookie });
      for (let i = 0; i < maxFailures; i++) {
        expect((await change(WRONG)).status).toBe(400);
      }
      expect((await change(member.password)).status).toBe(423);
      expect((await signIn()).status).toBe(423);
    });

    it("so do wrong passwords at Better Auth's /verify-password (it answers over HTTP)", async () => {
      const cookie = await loggedIn();
      const verify = (password: string) => post(auth, '/verify-password', { password }, { cookie });
      expect((await verify(member.password)).status).toBe(200);
      for (let i = 0; i < maxFailures; i++) {
        expect((await verify(WRONG)).status).toBe(400);
      }
      expect((await verify(member.password)).status).toBe(423);
      expect((await signIn()).status).toBe(423);
    });
  });

  describe('invite code (until registration opens)', () => {
    const signUpWith = (a: Auth, inviteCode?: string) =>
      post(a, '/sign-up/email', inviteCode === undefined ? member : { ...member, inviteCode });

    it('sign-up needs a valid code; nothing is stored or sent without one', async () => {
      const inviteOnly = createAuth(config({ signUp: { open: false, codes: ['another-code-here', INVITE] } }));
      for (const code of [undefined, '', 'not-the-right-code', INVITE.toUpperCase(), `${INVITE} `]) {
        const res = await signUpWith(inviteOnly, code);
        expect(res.status).toBe(403);
        expect(await codeOf(res)).toBe(AUTH_ERRORS.INVITE_CODE_INVALID.code);
      }
      expect(await rows('users')).toEqual([]);
      expect(mailer.sent).toEqual([]);
      expect((await signUpWith(inviteOnly, INVITE)).status).toBe(200);
      expect(await db.query('SELECT email FROM users')).toEqual([{ email: member.email }]);
    });

    it('open registration needs no code', async () => {
      expect((await signUpWith(auth)).status).toBe(200);
    });

    it('Google logs in existing members only while sign-up needs a code', () => {
      const google = { clientId: 'client-id', clientSecret: 'client-secret' };
      const disableSignUp = (c: AuthConfig) => {
        const options = authOptions(c).socialProviders?.google;
        return typeof options === 'function' ? undefined : options?.disableSignUp;
      };
      expect(disableSignUp(config({ google, signUp: { open: false, codes: [INVITE] } }))).toBe(true);
      expect(disableSignUp(config({ google }))).toBe(false);
    });
  });

  describe('changing the email or deleting the account needs the password again', () => {
    const NEW_EMAIL = 'hana.new@example.com';

    it('change email: the password first; the new address gets a link and changes once it is opened', async () => {
      const cookie = await loggedIn();
      const change = (password?: string) =>
        post(auth, '/change-email', password === undefined ? { newEmail: NEW_EMAIL } : { newEmail: NEW_EMAIL, password }, { cookie });
      const missing = await change();
      expect(missing.status).toBe(400);
      expect(await codeOf(missing)).toBe(AUTH_ERRORS.PASSWORD_REQUIRED.code);
      const wrong = await change(WRONG);
      expect(wrong.status).toBe(400);
      expect(await codeOf(wrong)).toBe(AUTH_ERRORS.INVALID_PASSWORD.code);
      expect(await db.query('SELECT email FROM sign_in_failures')).toEqual([{ email: member.email }]);
      expect((await change(member.password)).status).toBe(200);
      expect(await rows('sign_in_failures')).toEqual([]);
      const link = mailer.last('verify-email')!;
      expect(link.to).toBe(NEW_EMAIL);
      expect(await db.query('SELECT email FROM users')).toEqual([{ email: member.email }]);
      await open(link.url);
      expect(await db.query('SELECT email, email_verified FROM users')).toEqual([{ email: NEW_EMAIL, email_verified: true }]);
      expect((await signIn(member.password, NEW_EMAIL)).status).toBe(200);
    });

    it('wrong passwords here count toward the lock', async () => {
      const cookie = await loggedIn();
      const remove = (password: string) => post(auth, '/delete-user', { password }, { cookie });
      for (let i = 0; i < SIGN_IN_LOCK.maxFailures; i++) {
        expect((await remove(WRONG)).status).toBe(400);
      }
      const locked = await remove(member.password);
      expect(locked.status).toBe(423);
      expect(Number(locked.headers.get('retry-after'))).toBeGreaterThan(0);
      expect((await signIn()).status).toBe(423);
      expect(await rows('users')).toHaveLength(1);
    });

    it('delete account: with the password, the member and their login and lock rows are gone', async () => {
      const cookie = await loggedIn();
      const remove = (body: object) => post(auth, '/delete-user', body, { cookie });
      expect(await codeOf(await remove({}))).toBe(AUTH_ERRORS.PASSWORD_REQUIRED.code);
      expect(await codeOf(await remove({ password: WRONG }))).toBe(AUTH_ERRORS.INVALID_PASSWORD.code);
      expect(await rows('users')).toHaveLength(1);
      expect((await remove({ password: member.password })).status).toBe(200);
      for (const table of ['users', 'sessions', 'auth_accounts', 'sign_in_failures', 'sign_in_locks']) {
        expect(await rows(table)).toEqual([]);
      }
    });

    it(`a member without a password (Google) confirms by a log-in in the last ${REAUTH_MINUTES} minutes`, async () => {
      const cookie = await loggedIn();
      await db.query("UPDATE auth_accounts SET provider_id = 'google', password = NULL");
      // Passwords tried on the address lock password log-ins, not this member's confirmation
      for (let i = 0; i < SIGN_IN_LOCK.maxFailures; i++) {
        await signIn('any password here');
      }
      expect(await rows('sign_in_locks')).toHaveLength(1);
      await db.query(`UPDATE sessions SET created_at = now() - interval '${REAUTH_MINUTES + 1} minutes'`);
      for (const [path, body] of [['/delete-user', {}], ['/change-email', { newEmail: NEW_EMAIL }]] as const) {
        const stale = await post(auth, path, body, { cookie });
        expect(stale.status).toBe(403);
        expect(await codeOf(stale)).toBe(AUTH_ERRORS.SESSION_NOT_FRESH.code);
      }
      await db.query('UPDATE sessions SET created_at = now()');
      expect((await post(auth, '/delete-user', {}, { cookie })).status).toBe(200);
      for (const table of ['users', 'sign_in_failures', 'sign_in_locks']) {
        expect(await rows(table)).toEqual([]);
      }
    });

    it('not signed in: the endpoints answer as before', async () => {
      expect((await post(auth, '/delete-user', { password: member.password })).status).toBe(401);
      expect((await post(auth, '/change-email', { newEmail: NEW_EMAIL, password: member.password })).status).toBe(401);
    });
  });

  describe('rate limits (on in production)', () => {
    let tries = 0;
    /** A wrong sign-in over HTTP, a new address each time (so the log-in lock stays out of it) */
    const httpSignIn = (limited: Auth, ip: string) =>
      post(limited, '/sign-in/email', { email: `try${++tries}@example.com`, password: WRONG }, { 'x-real-ip': ip });

    it('stops one address after the sign-in limit, keeps the count in the database, and lets other addresses in', async () => {
      const limited = createAuth(config({ rateLimit: true }));
      const { max } = AUTH_RATE_LIMITS['/sign-in/email'];
      for (let i = 0; i < max; i++) {
        expect((await httpSignIn(limited, '203.0.113.5')).status).toBe(401);
      }
      const blocked = await httpSignIn(limited, '203.0.113.5');
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers.get('x-retry-after'))).toBeGreaterThan(0);
      expect((await httpSignIn(limited, '198.51.100.7')).status).toBe(401);
      // A second server instance sees the same count
      const otherInstance = createAuth(config({ rateLimit: true }));
      expect((await httpSignIn(otherInstance, '203.0.113.5')).status).toBe(429);
      const [row] = await db.query<{ count: number }>("SELECT count FROM rate_limits WHERE key LIKE '%203.0.113.5%'");
      expect(Number(row!.count)).toBe(max);
    });

    it('is off unless asked for, outside production', async () => {
      for (let i = 0; i <= AUTH_RATE_LIMITS['/sign-in/email'].max; i++) {
        expect((await httpSignIn(auth, '203.0.113.5')).status).toBe(401);
      }
    });
  });
});
