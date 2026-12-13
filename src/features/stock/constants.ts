import { Clock, Hourglass, Search, Server, WifiOff, type LucideIcon } from 'lucide-react';
import type { ErrorTone } from '@/components/common/ErrorState';
import type { StockErrorKind } from './utils';

/**
 * "Try" chips under the Home search (Figma 01 Home). These four have saved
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

/** id of the Home search box, so "Search again" can put the cursor back in it */
export const SEARCH_INPUT_ID = 'home-stock-search';

/**
 * Designed error states for a failed check (Figma 02 Stock check · Error: not
 * found, ④ Errors: 429, 500, 504, Offline): tone, icon, message keys and buttons.
 * Live data down without a saved check has no own frame; it uses the 504 look.
 */
export const STOCK_ERRORS: Record<StockErrorKind, {
  tone: ErrorTone;
  icon: LucideIcon;
  codeKey: string;
  titleKey: string;
  bodyKey: string;
  actions: readonly ('retry' | 'searchAgain' | 'screener')[];
}> = {
  notFound: { tone: 'info', icon: Search, codeKey: 'stockErrNotFoundCode', titleKey: 'stockErrNotFoundTitle', bodyKey: 'stockErrNotFoundBody', actions: ['searchAgain', 'screener'] },
  timeout: { tone: 'warning', icon: Clock, codeKey: 'stockErrTimeoutCode', titleKey: 'stockErrTimeoutTitle', bodyKey: 'stockErrTimeoutBody', actions: ['retry'] },
  liveDown: { tone: 'warning', icon: Clock, codeKey: 'stockErrLiveDownCode', titleKey: 'stockErrLiveDownTitle', bodyKey: 'stockErrLiveDownBody', actions: ['retry', 'screener'] },
  busy: { tone: 'warning', icon: Hourglass, codeKey: 'stockErrBusyCode', titleKey: 'stockErrBusyTitle', bodyKey: 'stockErrBusyBody', actions: ['retry', 'screener'] },
  offline: { tone: 'neutral', icon: WifiOff, codeKey: 'stockErrOfflineCode', titleKey: 'stockErrOfflineTitle', bodyKey: 'stockErrOfflineBody', actions: ['retry'] },
  server: { tone: 'error', icon: Server, codeKey: 'errorPageCode', titleKey: 'errorPageTitle', bodyKey: 'stockErrServerBody', actions: ['retry'] },
};
