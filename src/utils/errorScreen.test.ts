import { describe, expect, it } from 'vitest';
import { errorScreenKind } from './errorScreen';

const withStatus = (status: number) => Object.assign(new Error('x'), { status });

describe('errorScreenKind', () => {
  it('offline wins over everything', () => {
    expect(errorScreenKind(withStatus(404), false)).toBe('offline');
  });

  it('maps the HTTP statuses that have their own screen', () => {
    expect(errorScreenKind(withStatus(401), true)).toBe('unauthorized');
    expect(errorScreenKind(withStatus(403), true)).toBe('forbidden');
    expect(errorScreenKind(withStatus(404), true)).toBe('notFound');
    expect(errorScreenKind(withStatus(429), true)).toBe('tooManyRequests');
    expect(errorScreenKind(withStatus(503), true)).toBe('maintenance');
    expect(errorScreenKind(withStatus(504), true)).toBe('timeout');
  });

  it('a timeout by name', () => {
    expect(errorScreenKind(new DOMException('slow', 'TimeoutError'), true)).toBe('timeout');
  });

  it('anything else, other statuses and server errors without details, is a server error', () => {
    expect(errorScreenKind(withStatus(500), true)).toBe('server');
    expect(errorScreenKind(withStatus(418), true)).toBe('server');
    expect(errorScreenKind(Object.assign(new Error('x'), { digest: 'abc' }), true)).toBe('server');
    expect(errorScreenKind(null, true)).toBe('server');
  });
});
