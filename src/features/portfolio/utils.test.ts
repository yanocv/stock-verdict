import { describe, it, expect } from 'vitest';
import { signedPoints } from './utils';

describe('signedPoints', () => {
  it('shows a difference of returns in signed points', () => {
    expect(signedPoints(0.052)).toBe('+5.2');
    expect(signedPoints(-0.031)).toBe('−3.1');
    expect(signedPoints(0.0001)).toBe('0.0');
  });
});
