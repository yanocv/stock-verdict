import { describe, it, expect } from 'vitest';
import { FINANCIAL_ARMS, financialArmOf } from './financialArms';

describe('financialArmOf', () => {
  it('names the arm for listed tickers only', () => {
    expect(financialArmOf('8267.t')).toBe(FINANCIAL_ARMS['8267.T']);
    expect(financialArmOf('7203.T')).toBeNull();
  });
});
