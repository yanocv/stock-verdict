// @vitest-environment node
// (jsdom drops the browser-only headers Origin and Sec-Fetch-Site from a Request; the routes run on Node)
import { describe, it, expect } from 'vitest';
import { mutationRefusal } from './requestGuard';

const URL_ = 'http://localhost:3000/api/portfolio';
const req = (headers: Record<string, string>) => new Request(URL_, { method: 'POST', headers, body: '{}' });
const json = { 'content-type': 'application/json' };

describe('mutationRefusal', () => {
  it('passes a JSON change from this site', () => {
    expect(mutationRefusal(req({ ...json, origin: 'http://localhost:3000' }))).toBeNull();
    expect(mutationRefusal(req({ 'content-type': 'application/json; charset=utf-8', 'sec-fetch-site': 'same-origin' }))).toBeNull();
  });

  it("refuses a change from another site's page", () => {
    expect(mutationRefusal(req({ ...json, origin: 'https://evil.example' }))).toBe('cross_site');
    expect(mutationRefusal(req({ ...json, origin: 'null' }))).toBe('cross_site');
    expect(mutationRefusal(req({ ...json, 'sec-fetch-site': 'cross-site' }))).toBe('cross_site');
    expect(mutationRefusal(req({ ...json, 'sec-fetch-site': 'same-site' }))).toBe('cross_site');
  });

  it('refuses a form or text body, which another site could send without asking', () => {
    expect(mutationRefusal(req({ 'content-type': 'text/plain', origin: 'http://localhost:3000' }))).toBe('not_json');
    expect(mutationRefusal(req({ 'content-type': 'application/x-www-form-urlencoded' }))).toBe('not_json');
    expect(mutationRefusal(req({}))).toBe('not_json');
  });

  it('lets scripts and tools without browser headers through the origin check', () => {
    expect(mutationRefusal(req(json))).toBeNull();
  });
});
