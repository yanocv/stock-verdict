import { EXTERNAL_LINKS, ROUTES } from '@/constants/routes';

/**
 * "Try:" tags under the Home search (Figma 01 Home). These four have saved
 * analyses (DEMO_TICKERS, CALCULATIONS §1.2), so they answer even when Yahoo is down.
 * Names are fixed company names, not translated; phones show the ticker only.
 */
export const TRY_TICKERS = [
  { ticker: '7203.T', label: '7203', name: 'Toyota' },
  { ticker: '6762.T', label: '6762', name: 'TDK' },
  { ticker: '4751.T', label: '4751', name: 'CyberAgent' },
  { ticker: 'AAPL', label: 'AAPL', name: 'Apple' },
] as const;

/** Tags shown on phones (Figma mobile Home shows three) */
export const MOBILE_TRY_COUNT = 3;

/** Longest text the search box accepts (company names included) */
export const SEARCH_MAX_LENGTH = 60;

/** Wait this long after the last keystroke before asking for suggestions */
export const SEARCH_DEBOUNCE_MS = 280;

/** Shortcut cards under the markets on Home; phones show only the first, as a button */
export const HOME_SHORTCUTS = [
  { href: ROUTES.SCREENER, titleKey: 'navScreener', bodyKey: 'homeScreenerBody', actionKey: 'homeScreenerAction' },
  { href: EXTERNAL_LINKS.HOW_IT_WORKS, titleKey: 'navHowItWorks', bodyKey: 'homeHowBody', actionKey: 'homeHowAction', external: true },
  { href: ROUTES.SIMULATOR, titleKey: 'navSimulator', bodyKey: 'homeSimulatorBody', actionKey: 'homeSimulatorAction' },
] as const;
