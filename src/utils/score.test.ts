import { describe, it, expect } from 'vitest';
import { confidenceLabelKey, scoreLabelKey, scoreTone } from './score';

describe('scoreTone', () => {
  it('is good from 7 (where a BUY can start), fair from 4, poor below', () => {
    expect(scoreTone(7)).toBe('good');
    expect(scoreTone(6.9)).toBe('fair');
    expect(scoreTone(4)).toBe('fair');
    expect(scoreTone(3.9)).toBe('poor');
  });
});

describe('scoreLabelKey', () => {
  it('names each band', () => {
    expect([8, 6, 4.5, 3, 1].map(scoreLabelKey)).toEqual(['scoreStrong', 'scoreGood', 'scoreFair', 'scoreWeak', 'scorePoor']);
  });
});

describe('confidenceLabelKey', () => {
  it('names each band', () => {
    expect([85, 70, 55, 40, 20].map(confidenceLabelKey)).toEqual(['confVeryHigh', 'confHigh', 'confModerate', 'confLow', 'confVeryLow']);
  });
});
