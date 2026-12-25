import { timingSafeEqual } from 'node:crypto';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import type { SignUpRule } from './settings';
import type { SignInLock } from './signInLock';

/**
 * Account rules Better Auth doesn't have on its own (01 Requirements §3-1, §6;
 * CALCULATIONS §14), as its before and after hooks:
 *
 * - the log-in lock: every wrong password counts toward it (SIGN_IN_LOCK): at
 *   sign-in, the current one when changing it, Better Auth's `/verify-password`,
 *   and when a member confirms a change. The 5th still gets the usual
 *   wrong-password answer (an after hook can't change Better Auth's status);
 *   from then on, until the lock ends, the password isn't checked at all and
 *   every try gets 423 with Retry-After, so a right one doesn't get in either.
 *   An address without an account counts the same, so the answers don't tell
 *   which addresses have one;
 * - sign-up needs an invite code until registration opens (SignUpRule);
 * - changing the email or deleting the account needs the password again, or,
 *   for a member without one (Google only), a log-in within REAUTH_MINUTES.
 *   Changing the password asks for the current one itself.
 */

/** A member without a password confirms a change by logging in again within this time */
export const REAUTH_MINUTES = 10;

/** The codes in an error body, for the screens to translate (01 Requirements §3-1) */
export const AUTH_ERRORS = {
  ACCOUNT_LOCKED: { code: 'ACCOUNT_LOCKED', message: 'Too many wrong passwords: try again later' },
  INVITE_CODE_INVALID: { code: 'INVITE_CODE_INVALID', message: 'Signing up needs a valid invite code' },
  PASSWORD_REQUIRED: { code: 'PASSWORD_REQUIRED', message: 'Enter your password to confirm' },
  INVALID_PASSWORD: { code: 'INVALID_PASSWORD', message: 'Invalid password' },
  SESSION_NOT_FRESH: { code: 'SESSION_NOT_FRESH', message: 'Log in again to confirm' },
} as const;

/** Changes that need the password again; their password is checked here */
const CONFIRMED_PATHS = new Set(['/change-email', '/delete-user']);
/** Where Better Auth checks the signed-in member's password itself (and answers INVALID_PASSWORD) */
const SESSION_PASSWORD_PATHS = new Set(['/change-password', '/verify-password']);

const textField = (body: unknown, key: string): string | null => {
  const value = body && typeof body === 'object' ? (body as Record<string, unknown>)[key] : undefined;
  return typeof value === 'string' && value !== '' ? value : null;
};

/** Same text, compared in constant time */
const sameText = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** 423 with the seconds until the lock ends */
const lockedError = (until: number, now: number) =>
  new APIError('LOCKED', AUTH_ERRORS.ACCOUNT_LOCKED, { 'Retry-After': String(Math.max(1, Math.ceil((until - now) / 1000))) });

export interface GuardOptions {
  lock: SignInLock;
  signUp: SignUpRule;
  now?: () => number;
}

export function authGuards({ lock, signUp, now = Date.now }: GuardOptions) {
  const refuseIfLocked = async (email: string) => {
    const until = await lock.lockedUntil(email);
    if (until !== null) {throw lockedError(until, now());}
  };

  const before = createAuthMiddleware(async (ctx) => {
    if (ctx.path === '/sign-up/email') {
      if (signUp.open) {return;}
      const code = textField(ctx.body, 'inviteCode');
      if (!code || !signUp.codes.some((c) => sameText(c, code))) {
        throw APIError.from('FORBIDDEN', AUTH_ERRORS.INVITE_CODE_INVALID);
      }
      return;
    }
    if (ctx.path === '/sign-in/email') {
      const email = textField(ctx.body, 'email');
      if (email) {await refuseIfLocked(email);} // without one, Better Auth answers the bad request
      return;
    }
    if (!SESSION_PASSWORD_PATHS.has(ctx.path) && !CONFIRMED_PATHS.has(ctx.path)) {return;}
    const session = await getSessionFromCtx(ctx);
    if (!session) {return;} // the endpoint answers: not signed in
    const { email } = session.user;
    if (SESSION_PASSWORD_PATHS.has(ctx.path)) {
      await refuseIfLocked(email); // Better Auth checks the password; the after hook counts it
      return;
    }

    const accounts = await ctx.context.internalAdapter.findAccounts(session.user.id);
    const hash = accounts.find((a) => a.providerId === 'credential' && a.password)?.password;
    if (!hash) {
      // No password (Google only): the session must come from a log-in just now.
      // There is no password to guess, so the lock doesn't apply
      if (now() - new Date(session.session.createdAt).getTime() > REAUTH_MINUTES * 60_000) {
        throw APIError.from('FORBIDDEN', AUTH_ERRORS.SESSION_NOT_FRESH);
      }
      return;
    }
    await refuseIfLocked(email);
    const password = textField(ctx.body, 'password');
    if (!password) {throw APIError.from('BAD_REQUEST', AUTH_ERRORS.PASSWORD_REQUIRED);}
    if (!(await ctx.context.password.verify({ hash, password }))) {
      await lock.recordFailure(email);
      throw APIError.from('BAD_REQUEST', AUTH_ERRORS.INVALID_PASSWORD);
    }
    await lock.clear(email);
  });

  const after = createAuthMiddleware(async (ctx) => {
    if (ctx.path !== '/sign-in/email' && !SESSION_PASSWORD_PATHS.has(ctx.path)) {return;}
    const email = ctx.path === '/sign-in/email'
      ? textField(ctx.body, 'email')
      : ((await getSessionFromCtx(ctx))?.user.email ?? null);
    if (!email) {return;}
    const returned: unknown = ctx.context.returned;
    if (!isAPIError(returned)) {
      await lock.clear(email);
      return;
    }
    const code = (returned.body as { code?: unknown } | undefined)?.code;
    if (code === 'INVALID_EMAIL_OR_PASSWORD' || code === 'INVALID_PASSWORD') {
      await lock.recordFailure(email);
    }
  });

  return { before, after };
}
