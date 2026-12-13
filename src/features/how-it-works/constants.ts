/** The eight steps of How it works (04 Screen Transitions): anchor id and title key, in page order */
export const STEPS = [
  { id: 'sources', titleKey: 'hiwSourcesTitle' },
  { id: 'scores', titleKey: 'hiwScoresTitle' },
  { id: 'buy', titleKey: 'hiwGatesTitle' },
  { id: 'fair-value', titleKey: 'hiwFairTitle' },
  { id: 'exit-plan', titleKey: 'hiwExitTitle' },
  { id: 'confidence', titleKey: 'hiwConfTitle' },
  { id: 'lenses', titleKey: 'hiwLensesTitle' },
  { id: 'settings', titleKey: 'hiwSettingsTitle' },
] as const;

export type StepId = (typeof STEPS)[number]['id'];

/** Placeholder of the "Try another stock" search: a ticker, the same in every language */
export const TRY_PLACEHOLDER = '7203';
