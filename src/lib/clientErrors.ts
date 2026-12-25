import { z } from 'zod';

/**
 * Errors from visitors' browsers (an error screen), as the server log gets
 * them (CALCULATIONS §1.4). Only the message, Next's digest and the page path
 * are kept: email addresses and long tokens are cut from the message, the
 * query string and hash from the path (a reset link carries its token there).
 */
export interface ClientErrorReport {
  message: string;
  digest?: string;
  path?: string;
}

/** Longest body the route reads */
export const MAX_REPORT_BYTES = 4096;
const MAX_MESSAGE = 500;
const MAX_PATH = 200;

const body = z.object({
  message: z.string().max(MAX_REPORT_BYTES),
  digest: z.string().max(64).regex(/^[\w-]*$/).optional(),
  path: z.string().max(MAX_REPORT_BYTES).optional(),
});

const scrub = (s: string): string =>
  s.replace(/[^\s@<>()[\]"']+@[^\s@<>()[\]"']+\.[A-Za-z]{2,}/g, '[email]').replace(/[A-Za-z0-9_-]{32,}/g, '[token]');

/** The report to log, or null when the body isn't one */
export function clientErrorReport(raw: unknown): ClientErrorReport | null {
  const r = body.safeParse(raw);
  if (!r.success) {return null;}
  const path = r.data.path?.split(/[?#]/)[0]?.slice(0, MAX_PATH);
  return {
    message: scrub(r.data.message).slice(0, MAX_MESSAGE),
    ...(r.data.digest ? { digest: r.data.digest } : {}),
    ...(path ? { path } : {}),
  };
}
