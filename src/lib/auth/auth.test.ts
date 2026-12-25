// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { getMigrations } from 'better-auth/db/migration';
import { AUTH_RATE_LIMITS, authOptions, createAuth, MIN_PASSWORD_LENGTH, SESSION_DAYS, type Auth } from './auth';
import { memoryMailer } from './mail';
import type { Db } from '@/lib/db/client';
import { DB_HOOK_TIMEOUT, openTestDbWithPool, resetTestDb, type TestPool } from '@/lib/db/testDb';

const BASE = 'http://localhost:3000';
const SECRET = 'test-secret-'.padEnd(40, 'x');
const member = { name: 'Hana', email: 'hana@example.com', password: 'correct horse battery' };

/** The session cookie from a response, as a Cookie header */
const cookieOf = (res: Response) =>
  res.headers.getSetCookie().map((c) => c.split(';')[0] ?? '').filter((c) => c.includes('session_token')).join('; ');

describe('sign-in (Better Auth on our tables)', () => {
  let db: Db;
  let pool: TestPool;
  let mailer: ReturnType<typeof memoryMailer>;
  let auth: Auth;

  beforeAll(async () => {
    ({ db, pool } = await openTestDbWithPool());
  }, DB_HOOK_TIMEOUT);
  afterAll(async () => {
    await db.close();
  });
  beforeEach(async () => {
    await resetTestDb(db);
    mailer = memoryMailer();
    auth = createAuth({ database: pool, mailer, secret: SECRET, baseURL: BASE });
  }, DB_HOOK_TIMEOUT);

  const signUp = () => auth.api.signUpEmail({ body: member });
  const signIn = (password = member.password) =>
    auth.api.signInEmail({ body: { email: member.email, password }, asResponse: true });
  const open = (url: string) => auth.handler(new Request(url));

  it('our schema is exactly what Better Auth expects (no table or column to add)', async () => {
    const plan = await getMigrations(authOptions({ database: pool, mailer, secret: SECRET, baseURL: BASE }), { throwOnUnsafe: false });
    expect(plan.toBeCreated).toEqual([]);
    expect(plan.toBeAdded).toEqual([]);
  });

  it('sign-up sends an address check; no login before the address is confirmed', async () => {
    await signUp();
    const rows = await db.query<{ email: string; email_verified: boolean; language: string }>('SELECT email, email_verified, language FROM users');
    expect(rows).toEqual([{ email: member.email, email_verified: false, language: 'en' }]);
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
    expect((await signIn('wrong password here')).status).toBe(401);
    expect((await signIn()).status).toBe(200);
    const [stored] = await db.query<{ password: string }>("SELECT password FROM auth_accounts WHERE provider_id = 'credential'");
    expect(stored!.password).not.toContain(member.password);
  });

  it('rejects a password shorter than the minimum', async () => {
    await expect(auth.api.signUpEmail({ body: { ...member, password: 'x'.repeat(MIN_PASSWORD_LENGTH - 1) } })).rejects.toThrow();
  });

  it('a password reset ends every session of the member', async () => {
    await signUp();
    await open(mailer.last('verify-email')!.url);
    const cookie = cookieOf(await signIn());
    await auth.api.requestPasswordReset({ body: { email: member.email, redirectTo: `${BASE}/reset-password` } });
    const token = new URL(mailer.last('reset-password')!.url).pathname.split('/').pop()!;
    await auth.api.resetPassword({ body: { token, newPassword: 'a brand new password' } });
    expect(await auth.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    expect((await signIn()).status).toBe(401);
    expect((await signIn('a brand new password')).status).toBe(200);
  });

  it('deleting a user removes their sessions and login (cascade)', async () => {
    await signUp();
    await open(mailer.last('verify-email')!.url);
    await signIn();
    await db.query('DELETE FROM users');
    expect(await db.query('SELECT 1 FROM sessions')).toEqual([]);
    expect(await db.query('SELECT 1 FROM auth_accounts')).toEqual([]);
  });

  it('sign-up answers the same for an address that already has an account (no way to test addresses)', async () => {
    const first = await signUp();
    const again = await auth.api.signUpEmail({ body: { ...member, password: 'another password here' } });
    expect(first.token).toBeNull();
    expect(again.token).toBeNull();
    expect(again.user.email).toBe(member.email);
    expect(await db.query('SELECT 1 FROM users')).toHaveLength(1);
  });

  describe('rate limits (on in production)', () => {
    /** A sign-in sent over HTTP, as a browser would: the limits apply to requests, not to auth.api calls */
    const httpSignIn = (limited: Auth, ip: string) =>
      limited.handler(new Request(`${BASE}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE, 'x-real-ip': ip },
        body: JSON.stringify({ email: member.email, password: 'wrong password here' }),
      }));

    it('stops one address after the sign-in limit, keeps the count in the database, and lets other addresses in', async () => {
      const limited = createAuth({ database: pool, mailer, secret: SECRET, baseURL: BASE, rateLimit: true });
      const { max } = AUTH_RATE_LIMITS['/sign-in/email'];
      for (let i = 0; i < max; i++) {
        expect((await httpSignIn(limited, '203.0.113.5')).status).toBe(401);
      }
      const blocked = await httpSignIn(limited, '203.0.113.5');
      expect(blocked.status).toBe(429);
      expect(Number(blocked.headers.get('x-retry-after'))).toBeGreaterThan(0);
      expect((await httpSignIn(limited, '198.51.100.7')).status).toBe(401);
      // A second server instance sees the same count
      const otherInstance = createAuth({ database: pool, mailer, secret: SECRET, baseURL: BASE, rateLimit: true });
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
