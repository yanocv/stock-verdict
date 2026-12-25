import { describe, it, expect } from 'vitest';
import { clientErrorReport } from './clientErrors';

describe('clientErrorReport', () => {
  it('keeps the message, digest and page path', () => {
    expect(clientErrorReport({ message: 'Cannot read properties of undefined', digest: '2863481925', path: '/screener' })).toEqual({
      message: 'Cannot read properties of undefined', digest: '2863481925', path: '/screener',
    });
  });

  it('cuts addresses and tokens from the message, and the query from the path', () => {
    const r = clientErrorReport({
      message: 'No account for ana.silva@example.com (token eyJhbGciOiJIUzI1NiJ9abcdefghijklmnopqrstu)',
      path: '/reset-password?token=abc123&email=x@y.com#top',
    });
    expect(r).toEqual({ message: 'No account for [email] (token [token])', path: '/reset-password' });
  });

  it('caps the lengths and refuses what is not a report', () => {
    expect(clientErrorReport({ message: 'word '.repeat(800) })!.message).toHaveLength(500);
    // a chunk path stays readable; only a long unbroken run counts as a token
    expect(clientErrorReport({ message: 'Loading chunk failed: /_next/static/chunks/4bd1b696-1234abcd.js' })!.message).toContain('/_next/static/chunks/4bd1b696-1234abcd.js');
    expect(clientErrorReport({ message: 'a', digest: 'not a digest!' })).toBeNull();
    expect(clientErrorReport({ digest: '1' })).toBeNull();
    expect(clientErrorReport('boom')).toBeNull();
    expect(clientErrorReport(null)).toBeNull();
  });
});
