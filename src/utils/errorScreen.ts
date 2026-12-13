import type { ErrorScreenKind } from '@/constants/errorScreens';

const BY_STATUS: Record<number, ErrorScreenKind> = {
  401: 'unauthorized',
  403: 'forbidden',
  404: 'notFound',
  429: 'tooManyRequests',
  503: 'maintenance',
  504: 'timeout',
};

/**
 * Which error screen fits an error that reached app/error.tsx. Offline wins (nothing can load);
 * then an HTTP status the error carries (`status`, e.g. from a failed fetch); then a timeout by
 * name; everything else is a server error. Errors thrown on the server arrive without details
 * (only `digest`), so they always show the server screen.
 */
export function errorScreenKind(error: unknown, online: boolean): ErrorScreenKind {
  if (!online) {
    return 'offline';
  }
  if (error && typeof error === 'object') {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number' && status in BY_STATUS) {
      return BY_STATUS[status]!;
    }
    const name = (error as { name?: unknown }).name;
    if (name === 'TimeoutError') {
      return 'timeout';
    }
  }
  return 'server';
}
