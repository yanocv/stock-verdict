import { Clock, Hourglass, Lock, Map as MapIcon, Server, ShieldX, WifiOff, Wrench, type LucideIcon } from 'lucide-react';
import type { ErrorTone } from '@/components/common/ErrorState';

/** The full-page error cases (Figma 01, section ④ Errors; issue #30) */
export type ErrorScreenKind = 'notFound' | 'unauthorized' | 'forbidden' | 'tooManyRequests' | 'server' | 'maintenance' | 'timeout' | 'offline';

/** What a button on an error screen does: try the page again, go Home, or log in */
export type ErrorScreenAction = 'retry' | 'home' | 'login';

type ErrorScreenSpec = {
  /** HTTP status shown in the small line above the title; none for offline */
  status: number | null;
  tone: ErrorTone;
  icon: LucideIcon;
  codeKey: string;
  titleKey: string;
  bodyKey: string;
  /** In order: the first is the main (Primary) button */
  actions: readonly ErrorScreenAction[];
};

export const ERROR_SCREENS: Record<ErrorScreenKind, ErrorScreenSpec> = {
  notFound: { status: 404, tone: 'neutral', icon: MapIcon, codeKey: 'errScreenNotFoundCode', titleKey: 'notFoundTitle', bodyKey: 'notFoundBody', actions: ['home'] },
  unauthorized: { status: 401, tone: 'info', icon: Lock, codeKey: 'errScreenUnauthorizedCode', titleKey: 'errScreenUnauthorizedTitle', bodyKey: 'errScreenUnauthorizedBody', actions: ['login', 'home'] },
  forbidden: { status: 403, tone: 'info', icon: ShieldX, codeKey: 'errScreenForbiddenCode', titleKey: 'errScreenForbiddenTitle', bodyKey: 'errScreenForbiddenBody', actions: ['home'] },
  tooManyRequests: { status: 429, tone: 'warning', icon: Hourglass, codeKey: 'errScreenTooManyCode', titleKey: 'errScreenTooManyTitle', bodyKey: 'errScreenTooManyBody', actions: ['retry', 'home'] },
  server: { status: 500, tone: 'error', icon: Server, codeKey: 'errorPageCode', titleKey: 'errorPageTitle', bodyKey: 'errorPageBody', actions: ['retry', 'home'] },
  maintenance: { status: 503, tone: 'warning', icon: Wrench, codeKey: 'errScreenMaintenanceCode', titleKey: 'errScreenMaintenanceTitle', bodyKey: 'errScreenMaintenanceBody', actions: ['retry'] },
  timeout: { status: 504, tone: 'warning', icon: Clock, codeKey: 'errScreenTimeoutCode', titleKey: 'errScreenTimeoutTitle', bodyKey: 'errScreenTimeoutBody', actions: ['retry', 'home'] },
  offline: { status: null, tone: 'neutral', icon: WifiOff, codeKey: 'errScreenOfflineCode', titleKey: 'errScreenOfflineTitle', bodyKey: 'errScreenOfflineBody', actions: ['retry'] },
};
