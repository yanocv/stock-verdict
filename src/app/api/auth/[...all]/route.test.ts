// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

const getAuth = vi.fn();
vi.mock('@/lib/auth/instance', () => ({ getAuth: () => getAuth() }));

const { GET, POST } = await import('./route');

describe('/api/auth', () => {
  beforeEach(() => getAuth.mockReset());

  it('is 404 while accounts are off or there is no database', async () => {
    getAuth.mockResolvedValue(null);
    const res = await POST(new Request('http://localhost/api/auth/sign-up/email', { method: 'POST' }));
    expect(res.status).toBe(404);
  });

  it('hands every request to Better Auth when accounts are on', async () => {
    const handler = vi.fn(async () => Response.json({ ok: true }));
    getAuth.mockResolvedValue({ handler });
    const req = new Request('http://localhost/api/auth/get-session');
    expect((await GET(req)).status).toBe(200);
    expect(handler).toHaveBeenCalledWith(req);
  });
});
