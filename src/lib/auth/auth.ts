import { betterAuth, type BetterAuthOptions } from 'better-auth';
import type { Db } from '@/lib/db/client';
import { authGuards } from './guards';
import type { AuthMailer } from './mail';
import type { SignUpRule } from './settings';
import { createSignInLock } from './signInLock';

/**
 * Sign-in (#32; 01 Requirements §3-1, §6; 02 Tech Stack): Better Auth on our
 * own Postgres. Its four models are stored in `users`, `sessions`,
 * `auth_accounts` and `verifications` (src/lib/db/schema.ts) with snake_case
 * columns, like every other table. Rules (CALCULATIONS §14):
 *
 * - email and password; the address must be confirmed before the first login
 *   (the link logs the member in), Google when its keys are set;
 * - sign-up needs an invite code until registration opens (`signUp`), and
 *   Google then logs in existing members only;
 * - 5 wrong passwords in 15 minutes lock the address for 15 minutes
 *   (signInLock.ts, guards.ts);
 * - a session lasts 30 days after the last visit, renewed at most once a day;
 * - a password reset ends every session of that member and the lock on the
 *   address; the member can end every session too (log out on all devices,
 *   `/revoke-sessions`);
 * - changing the email (a link to the new address) or deleting the account
 *   needs the password again; a member without one logs in again first;
 * - tries per client address are limited (AUTH_RATE_LIMITS), in production.
 */

const DAY_SECONDS = 24 * 60 * 60;
/** Sessions end this long after the last visit (owner, #10) */
export const SESSION_DAYS = 30;
/** A visit renews the session at most this often */
export const SESSION_RENEW_DAYS = 1;
/** Shortest password accepted */
export const MIN_PASSWORD_LENGTH = 8;
/** The address-check and reset links work this long */
export const LINK_HOURS = 1;

const MINUTE = 60;
/**
 * Tries per client address (CALCULATIONS §14), counted in the database
 * (`rate_limits`) so every server instance shares one count. Better Auth's
 * own defaults (3 sign-ins per 10 s, kept in each instance's memory) would let
 * one address try thousands of passwords a day across Vercel's instances.
 */
export const AUTH_RATE_LIMITS = {
  '/sign-in/email': { window: 15 * MINUTE, max: 10 },
  '/sign-up/email': { window: 60 * MINUTE, max: 5 },
  '/request-password-reset': { window: 60 * MINUTE, max: 3 },
  '/send-verification-email': { window: 60 * MINUTE, max: 3 },
  '/reset-password': { window: 15 * MINUTE, max: 5 },
} as const;

/** A `pg` Pool, or anything with its `connect` (the in-process Postgres in tests) */
export type AuthDatabase = NonNullable<BetterAuthOptions['database']>;

export interface AuthConfig {
  database: AuthDatabase;
  /** The app's database, for the log-in lock (`sign_in_failures`, `sign_in_locks`) */
  db: Db;
  mailer: AuthMailer;
  /** Everyone may sign up, or only with an invite code (`signUpRule`) */
  signUp: SignUpRule;
  /** At least 32 characters; signs the session cookies (BETTER_AUTH_SECRET) */
  secret: string;
  /** Where the app runs, e.g. http://localhost:3000 (BETTER_AUTH_URL) */
  baseURL: string;
  /** Google sign-in, only when both keys are set */
  google?: { clientId: string; clientSecret: string } | null;
  /** Rate limits on (AUTH_RATE_LIMITS); default: in production only, Better Auth's own default */
  rateLimit?: boolean;
}

export function authOptions(config: AuthConfig): BetterAuthOptions {
  const { mailer, signUp } = config;
  const lock = createSignInLock(config.db);
  return {
    database: config.database,
    secret: config.secret,
    baseURL: config.baseURL,
    user: {
      modelName: 'users',
      fields: { emailVerified: 'email_verified', createdAt: 'created_at', updatedAt: 'updated_at' },
      additionalFields: {
        // The member's language for the app and the emails (§3-1)
        language: { type: 'string', required: false, defaultValue: 'en', input: true, fieldName: 'language' },
      },
      // Both need the password again (guards.ts). A new address gets a link
      // and changes only when it is opened; a taken one gets nothing
      changeEmail: { enabled: true },
      deleteUser: { enabled: true, afterDelete: async (user) => { await lock.clear(user.email); } },
    },
    session: {
      modelName: 'sessions',
      expiresIn: SESSION_DAYS * DAY_SECONDS,
      updateAge: SESSION_RENEW_DAYS * DAY_SECONDS,
      fields: {
        userId: 'user_id', expiresAt: 'expires_at', ipAddress: 'ip_address', userAgent: 'user_agent',
        createdAt: 'created_at', updatedAt: 'updated_at',
      },
    },
    account: {
      modelName: 'auth_accounts',
      fields: {
        userId: 'user_id', accountId: 'account_id', providerId: 'provider_id', accessToken: 'access_token',
        refreshToken: 'refresh_token', idToken: 'id_token', accessTokenExpiresAt: 'access_token_expires_at',
        refreshTokenExpiresAt: 'refresh_token_expires_at', createdAt: 'created_at', updatedAt: 'updated_at',
      },
    },
    verification: {
      modelName: 'verifications',
      fields: { expiresAt: 'expires_at', createdAt: 'created_at', updatedAt: 'updated_at' },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: LINK_HOURS * 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => mailer({ kind: 'reset-password', to: user.email, url }),
      // The reset link proves the address is the member's: the lock ends with it
      onPasswordReset: async ({ user }) => { await lock.clear(user.email); },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: LINK_HOURS * 60 * 60,
      sendVerificationEmail: async ({ user, url }) => mailer({ kind: 'verify-email', to: user.email, url }),
    },
    rateLimit: {
      enabled: config.rateLimit ?? process.env.NODE_ENV === 'production',
      storage: 'database',
      modelName: 'rate_limits',
      fields: { lastRequest: 'last_request' },
      customRules: AUTH_RATE_LIMITS,
    },
    hooks: authGuards({ lock, signUp }),
    advanced: {
      // The client address as Vercel sets it (it replaces any value a client
      // sends), read the same way as the app's own limits (lib/rateLimit.ts)
      ipAddress: { ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'] },
    },
    // Google can't create an account while sign-up needs an invite code
    ...(config.google ? { socialProviders: { google: { ...config.google, disableSignUp: !signUp.open } } } : {}),
  };
}

export const createAuth = (config: AuthConfig) => betterAuth(authOptions(config));

export type Auth = ReturnType<typeof createAuth>;
