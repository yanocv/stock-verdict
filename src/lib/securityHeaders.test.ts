import { describe, it, expect } from 'vitest';
import { contentSecurityPolicy, FRAME_ANCESTOR, securityHeaders } from './securityHeaders';

const directive = (csp: string, name: string) =>
  csp.split('; ').find((d) => d.startsWith(`${name} `))?.slice(name.length + 1).split(' ');

describe('contentSecurityPolicy', () => {
  it('locks scripts, connections, frames and plugins to this site in production', () => {
    const csp = contentSecurityPolicy(false);
    expect(directive(csp, 'default-src')).toEqual(["'self'"]);
    expect(directive(csp, 'script-src')).toEqual(["'self'", "'unsafe-inline'"]);
    expect(directive(csp, 'connect-src')).toEqual(["'self'"]);
    expect(directive(csp, 'object-src')).toEqual(["'none'"]);
    expect(directive(csp, 'frame-src')).toEqual(["'none'"]);
    expect(directive(csp, 'base-uri')).toEqual(["'self'"]);
    expect(directive(csp, 'form-action')).toEqual(["'self'"]);
    expect(csp).not.toContain('unsafe-eval');
  });

  it('lets only this site and the docs site frame the app', () => {
    expect(FRAME_ANCESTOR).toBe('https://yanocv.github.io');
    expect(directive(contentSecurityPolicy(false), 'frame-ancestors')).toEqual(["'self'", 'https://yanocv.github.io']);
  });

  it('adds eval and the hot-reload websocket in development only', () => {
    const csp = contentSecurityPolicy(true);
    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(csp, 'connect-src')).toEqual(["'self'", 'ws:', 'wss:']);
  });
});

describe('securityHeaders', () => {
  it('sends the CSP with nosniff, a referrer policy, a permissions policy and COOP', () => {
    const headers = Object.fromEntries(securityHeaders(false).map((h) => [h.key, h.value]));
    expect(headers['Content-Security-Policy']).toBe(contentSecurityPolicy(false));
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
    expect(headers['X-Frame-Options']).toBeUndefined();
  });
});
