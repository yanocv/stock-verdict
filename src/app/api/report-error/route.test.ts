// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import { POST } from './route';

const URL_ = 'http://localhost:3000/api/report-error';
const send = (body: string, headers: Record<string, string> = {}) =>
  POST(new Request(URL_, {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(body)), origin: 'http://localhost:3000', 'x-real-ip': '198.51.100.7', ...headers },
  }));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/report-error', () => {
  it('logs a report from this site, scrubbed, and stores nothing', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await send(JSON.stringify({ message: 'Boom for a@b.com', digest: '42', path: '/screener?x=1' }), { 'x-real-ip': '198.51.100.1' });
    expect(res.status).toBe(204);
    expect(log).toHaveBeenCalledWith('[client-error]', JSON.stringify({ message: 'Boom for [email]', digest: '42', path: '/screener' }));
  });

  it("refuses another site's page, a body over 4 KB, and what isn't a report", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await send('{"message":"x"}', { origin: 'https://evil.example', 'x-real-ip': '198.51.100.2' })).status).toBe(403);
    expect((await send(JSON.stringify({ message: 'x'.repeat(5000) }), { 'x-real-ip': '198.51.100.3' })).status).toBe(413);
    expect((await send('not json', { 'x-real-ip': '198.51.100.4' })).status).toBe(400);
    expect((await send('{"nope":1}', { 'x-real-ip': '198.51.100.5' })).status).toBe(400);
  });

  it('at most 10 a minute per visitor address', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      statuses.push((await send('{"message":"again"}', { 'x-real-ip': '198.51.100.6' })).status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 204)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect((await send('{"message":"other visitor"}', { 'x-real-ip': '198.51.100.8' })).status).toBe(204);
  });
});
