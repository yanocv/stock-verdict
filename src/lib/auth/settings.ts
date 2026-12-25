/**
 * The secret and address sign-in runs with (CALCULATIONS §14). Off the live
 * site, local fallbacks serve so a developer needs no setup. In production
 * both must be set, or sign-in stays off: the fallback secret is public in
 * this repository, so anyone could forge the session cookies and address-check
 * tokens it signs, and without an https address the links would point to
 * localhost and the cookies could lose their Secure flag.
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
