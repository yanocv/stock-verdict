/**
 * Security headers sent with every response (`headers()` in next.config.ts;
 * CALCULATIONS §1.4). Relative imports only, so next.config.ts can load it.
 */
import { EXTERNAL_LINKS } from '../constants/routes';

/** The docs site shows the live app in a frame (docs/demo.md): the only other site allowed to frame it */
export const FRAME_ANCESTOR = new URL(EXTERNAL_LINKS.DOCS).origin;

/**
 * Content-Security-Policy. Scripts need 'unsafe-inline': Next.js writes each
 * page's data as inline scripts, and the theme script runs before paint. A
 * hash would switch 'unsafe-inline' off and block Next's scripts, and a nonce
 * would make every page dynamic (no prerendered pages). Everything else is
 * locked to this site: no outside scripts, connections, frames or plugins,
 * and only the docs site may frame it. In development React also needs eval,
 * and hot reload a websocket.
 */
export function contentSecurityPolicy(dev: boolean): string {
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['font-src', ["'self'", 'data:']],
    ['connect-src', ["'self'", ...(dev ? ['ws:', 'wss:'] : [])]],
    ['frame-src', ["'none'"]],
    ['frame-ancestors', ["'self'", FRAME_ANCESTOR]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
  ];
  return directives.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
}

/**
 * No X-Frame-Options: it can't name the docs site, and browsers ignore it
 * when the CSP has frame-ancestors. No HSTS either: Vercel already sends
 * `max-age=63072000; includeSubDomains; preload` on every response.
 */
export function securityHeaders(dev: boolean): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(dev) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ];
}
