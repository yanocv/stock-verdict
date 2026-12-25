import { describe, it, expect } from 'vitest';
import { ApiError, errorKey, readJson } from './apiError';

const reply = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('readJson', () => {
  it('returns the JSON of a good reply', async () => {
    await expect(readJson(reply(200, { id: 3 }))).resolves.toEqual({ id: 3 });
  });

  it("throws the server's code and numbers, never its text", async () => {
    const err = await readJson(reply(400, { code: 'too_many_shares', params: { max: 200, note: 'x' } })).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'too_many_shares', status: 400, params: { max: 200 } });
  });

  it("reads a reply that isn't JSON, or has no code, as 'server'", async () => {
    await expect(readJson(reply(502, '<html>Bad gateway</html>'))).rejects.toMatchObject({ code: 'server', status: 502 });
    await expect(readJson(reply(500, { error: 'Internal' }))).rejects.toMatchObject({ code: 'server' });
    await expect(readJson(reply(200, 'not json'))).rejects.toMatchObject({ code: 'server' });
  });
});

describe('errorKey', () => {
  const keys = { invalid: 'apiErrInvalid' };
  it("maps a known code to the feature's key, an unknown one to apiErrServer, no reply to apiErrNetwork", () => {
    expect(errorKey(new ApiError('invalid', 400), keys)).toBe('apiErrInvalid');
    expect(errorKey(new ApiError('nope', 400), keys)).toBe('apiErrServer');
    expect(errorKey(new ApiError('toString', 400), keys)).toBe('apiErrServer');
    expect(errorKey(new TypeError('Failed to fetch'), keys)).toBe('apiErrNetwork');
  });
});
