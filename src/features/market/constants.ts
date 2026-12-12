import type { MacroRegime } from '@/lib/scoring/macroRegime';

/** Tiles shown on phones too (Figma 01 Home, mobile: two rows of two); the rest only from 768 px */
export const MOBILE_TILES: ReadonlySet<string> = new Set(['^N225', '1306.T', '^GSPC', 'JPY=X']);

/** Market condition title per regime (CALCULATIONS §3.3): risk-on favourable, risk-off unfavourable */
export const CONDITION_KEY: Record<MacroRegime, string> = {
  'risk-on': 'mktConditionFavourable',
  neutral: 'mktConditionNeutral',
  'risk-off': 'mktConditionUnfavourable',
};

/** How many index tiles the skeleton shows while the quotes load */
export const TILE_COUNT = 7;
