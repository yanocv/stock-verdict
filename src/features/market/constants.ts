import type { IndexPlace } from '@/app/api/market/route';
import type { MacroRegime } from '@/lib/scoring/macroRegime';

/** Market mood per regime (CALCULATIONS §3.3): message key and badge colour */
export const MOOD: Record<MacroRegime, { key: string; variant: 'buy' | 'wait' | 'avoid' }> = {
  'risk-on': { key: 'mktMoodRiskOn', variant: 'buy' },
  neutral: { key: 'mktMoodNeutral', variant: 'wait' },
  'risk-off': { key: 'mktMoodRiskOff', variant: 'avoid' },
};

/** Message key for where each index trades */
export const PLACE_KEY: Record<IndexPlace, string> = {
  tokyo: 'mktPlaceTokyo',
  newYork: 'mktPlaceNewYork',
  currency: 'mktPlaceCurrency',
};

/** Rows the skeleton shows while the prices load */
export const ROW_COUNT = 4;

/** Sparkline size in px (Figma 01, Home · wide) */
export const SPARK_WIDTH = 120;
export const SPARK_HEIGHT = 36;
