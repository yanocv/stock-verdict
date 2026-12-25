import { describe, it, expect } from 'vitest';
import { ApiError } from '@/utils/apiError';
import { PORTFOLIO_ERROR_CODES } from '@/lib/portfolio/errors';
import { portfolioErrorMessage, signedPoints } from './utils';
import { PORTFOLIO_ERROR_KEYS } from './constants';
import en from '@/messages/en/common.json';

describe('portfolioErrorMessage', () => {
  it("gives the message for the server's code with its numbers", () => {
    expect(portfolioErrorMessage(new ApiError('too_many_shares', 400, { max: 150 }))).toEqual({ key: 'pfErrTooManyShares', values: { max: 150 } });
    expect(portfolioErrorMessage(new ApiError('cross_site', 403))).toEqual({ key: 'apiErrCrossSite', values: {} });
    expect(portfolioErrorMessage(new TypeError('Failed to fetch'))).toEqual({ key: 'apiErrNetwork', values: {} });
  });

  it('every code the API can send has a message in the message files', () => {
    const messages = en as Record<string, string>;
    for (const code of PORTFOLIO_ERROR_CODES) {
      expect(messages[PORTFOLIO_ERROR_KEYS[code]], code).toBeTruthy();
    }
    expect(messages.apiErrNetwork).toBeTruthy();
  });
});

describe('signedPoints', () => {
  it('shows a difference of returns in signed points', () => {
    expect(signedPoints(0.052)).toBe('+5.2');
    expect(signedPoints(-0.031)).toBe('−3.1');
    expect(signedPoints(0.0001)).toBe('0.0');
  });
});
