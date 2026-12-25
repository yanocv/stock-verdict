/**
 * The secret and address sign-in runs with (CALCULATIONS §14). Off the live
 * site, local fallbacks serve so a developer needs no setup. In production
 * both must be set, or sign-in stays off: the fallback secret is public in
 * this repository, so anyone could forge the session cookies and address-check
 * tokens it signs, and without an https address the links would point to
 * localhost and the cookies could lose their Secure flag. Who may sign up:
 * `signUpRule` below.
 */

/** Signs local session cookies when BETTER_AUTH_SECRET isn't set; never used in production */
export const LOCAL_SECRET = 'kabucheck-local-development-secret-not-for-production';
export const LOCAL_BASE_URL = 'http://localhost:3000';
/** Shortest secret accepted in production (Better Auth's own minimum) */
export const MIN_SECRET_LENGTH = 32;

export interface AuthSettings {
  secret: string;
  baseURL: string;
}

/** null in production when BETTER_AUTH_SECRET (32+ characters) or an https:// BETTER_AUTH_URL is missing */
export function authSettings(env: Readonly<Record<string, string | undefined>>, production: boolean): AuthSettings | null {
  const secret = env.BETTER_AUTH_SECRET?.trim() || undefined;
  const baseURL = env.BETTER_AUTH_URL?.trim() || undefined;
  if (!production) {
    return { secret: secret ?? LOCAL_SECRET, baseURL: baseURL ?? LOCAL_BASE_URL };
  }
  if (!secret || secret.length < MIN_SECRET_LENGTH || secret === LOCAL_SECRET) {return null;}
  if (!baseURL || !baseURL.startsWith('https://')) {return null;}
  return { secret, baseURL };
}

/** Invite codes shorter than this are ignored: a short code could be guessed */
export const MIN_INVITE_CODE_LENGTH = 12;

/** Who may sign up: anyone, or only with one of the codes (none: nobody) */
export type SignUpRule = { open: true } | { open: false; codes: readonly string[] };

/**
 * Who may sign up (01 Requirements §6, Launch; CALCULATIONS §14): anyone once
 * REGISTRATION_OPEN=true. Until then only with one of SIGNUP_INVITE_CODES
 * (comma-separated, each at least MIN_INVITE_CODE_LENGTH characters). Without
 * codes nobody can sign up in production, and anyone can locally.
 */
export function signUpRule(env: Readonly<Record<string, string | undefined>>, production: boolean): SignUpRule {
  if (env.REGISTRATION_OPEN?.trim() === 'true') {return { open: true };}
  const codes = (env.SIGNUP_INVITE_CODES ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length >= MIN_INVITE_CODE_LENGTH);
  if (codes.length > 0) {return { open: false, codes };}
  return production ? { open: false, codes: [] } : { open: true };
}
