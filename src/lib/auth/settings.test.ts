import { describe, it, expect } from 'vitest';
import { authSettings, LOCAL_BASE_URL, LOCAL_SECRET, MIN_INVITE_CODE_LENGTH, MIN_SECRET_LENGTH, signUpRule } from './settings';

const SECRET = 's'.repeat(MIN_SECRET_LENGTH);

describe('authSettings', () => {
  it('uses the local fallbacks off the live site', () => {
    expect(authSettings({}, false)).toEqual({ secret: LOCAL_SECRET, baseURL: LOCAL_BASE_URL });
    expect(authSettings({ BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://localhost:3200' }, false)).toEqual({
      secret: SECRET, baseURL: 'http://localhost:3200',
    });
  });

  it('keeps sign-in off in production without a long enough secret', () => {
    const url = 'https://kabucheck.example';
    expect(authSettings({ BETTER_AUTH_URL: url }, true)).toBeNull();
    expect(authSettings({ BETTER_AUTH_SECRET: 's'.repeat(MIN_SECRET_LENGTH - 1), BETTER_AUTH_URL: url }, true)).toBeNull();
    expect(authSettings({ BETTER_AUTH_SECRET: '   ', BETTER_AUTH_URL: url }, true)).toBeNull();
    // The public fallback is never accepted, even when someone copies it into the settings
    expect(authSettings({ BETTER_AUTH_SECRET: LOCAL_SECRET, BETTER_AUTH_URL: url }, true)).toBeNull();
  });

  it('keeps sign-in off in production without an https address', () => {
    expect(authSettings({ BETTER_AUTH_SECRET: SECRET }, true)).toBeNull();
    expect(authSettings({ BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'http://kabucheck.example' }, true)).toBeNull();
  });

  it('runs in production with both set', () => {
    expect(authSettings({ BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: 'https://kabucheck.example' }, true)).toEqual({
      secret: SECRET, baseURL: 'https://kabucheck.example',
    });
  });
});

describe('signUpRule', () => {
  const code = 'c'.repeat(MIN_INVITE_CODE_LENGTH);

  it('is open once REGISTRATION_OPEN=true, codes or not', () => {
    expect(signUpRule({ REGISTRATION_OPEN: 'true' }, true)).toEqual({ open: true });
    expect(signUpRule({ REGISTRATION_OPEN: ' true ', SIGNUP_INVITE_CODES: code }, true)).toEqual({ open: true });
  });

  it('needs one of the invite codes until then, ignoring codes too short to be safe', () => {
    const other = 'd'.repeat(MIN_INVITE_CODE_LENGTH + 4);
    expect(signUpRule({ SIGNUP_INVITE_CODES: ` ${code} ,, short, ${other}` }, true)).toEqual({ open: false, codes: [code, other] });
    expect(signUpRule({ SIGNUP_INVITE_CODES: code, REGISTRATION_OPEN: 'yes' }, false)).toEqual({ open: false, codes: [code] });
  });

  it('without a usable code: nobody in production, anyone locally', () => {
    expect(signUpRule({}, true)).toEqual({ open: false, codes: [] });
    expect(signUpRule({ SIGNUP_INVITE_CODES: 'c'.repeat(MIN_INVITE_CODE_LENGTH - 1) }, true)).toEqual({ open: false, codes: [] });
    expect(signUpRule({}, false)).toEqual({ open: true });
  });
});
