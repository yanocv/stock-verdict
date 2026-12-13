/**
 * How a 0–10 score reads on screen, shared by the verdict card, the explanation and the screener.
 * The cut-offs follow the verdict: 7 is where a BUY can start (`verdict.buyMin`), under 4 leans AVOID.
 */
export type ScoreTone = 'good' | 'fair' | 'poor';

export function scoreTone(score: number): ScoreTone {
  if (score >= 7) {
    return 'good';
  }
  return score >= 4 ? 'fair' : 'poor';
}

export const SCORE_TEXT_CLASS: Record<ScoreTone, string> = {
  good: 'text-up',
  fair: 'text-warning',
  poor: 'text-down',
};

/** Bars, borders and SVG strokes (inline styles): theme variables, so they follow light and dark */
export const SCORE_COLOR: Record<ScoreTone, string> = {
  good: 'var(--up)',
  fair: 'var(--score-fair)',
  poor: 'var(--down)',
};

/** Text in an inline style: the middle band uses the text warning colour, which keeps 4.5:1 */
export const SCORE_TEXT_COLOR: Record<ScoreTone, string> = {
  good: 'var(--up)',
  fair: 'var(--warning)',
  poor: 'var(--down)',
};

/** Message key for the word under a score (Strong … Poor) */
export function scoreLabelKey(score: number): string {
  if (score >= 7) {
    return 'scoreStrong';
  }
  if (score >= 5.5) {
    return 'scoreGood';
  }
  if (score >= 4) {
    return 'scoreFair';
  }
  return score >= 2.5 ? 'scoreWeak' : 'scorePoor';
}

/** Message key for the confidence line (Very high … Very low) */
export function confidenceLabelKey(pct: number): string {
  if (pct >= 80) {
    return 'confVeryHigh';
  }
  if (pct >= 65) {
    return 'confHigh';
  }
  if (pct >= 50) {
    return 'confModerate';
  }
  return pct >= 35 ? 'confLow' : 'confVeryLow';
}

/** Bar fill for a score (screener score column), same cut-offs as the text colour */
export const SCORE_BAR_CLASS: Record<ScoreTone, string> = {
  good: 'bg-up',
  fair: 'bg-score-fair',
  poor: 'bg-down',
};
