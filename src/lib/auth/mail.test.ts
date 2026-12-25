import { describe, it, expect, vi, afterEach } from 'vitest';
import { logMailer, maskAddress } from './mail';

const mail = { kind: 'reset-password' as const, to: 'hana@example.com', url: 'http://localhost:3000/reset-password/secret-token' };

describe('maskAddress', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskAddress('hana@example.com')).toBe('h***@example.com');
    expect(maskAddress('not-an-address')).toBe('***');
  });
});

describe('logMailer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('prints the link locally, so a developer can open it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await logMailer(mail);
    expect(warn.mock.calls[0]?.[0]).toContain(mail.url);
  });

  it('never prints the link or the full address in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await logMailer(mail);
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).not.toContain('secret-token');
    expect(line).not.toContain('hana@');
    expect(line).toContain('h***@example.com');
    expect(line).toContain('reset-password');
  });
});
