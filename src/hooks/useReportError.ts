'use client';

import { useEffect } from 'react';

/**
 * Reports an error caught by an error boundary: to the console, and to the
 * server log through `/api/report-error` (CALCULATIONS §1.4), so errors in
 * visitors' browsers show in Vercel's logs. Only the message, Next's digest
 * and the page path are sent (the server cuts addresses and tokens again);
 * a report that fails is dropped.
 */
export function useReportError(error: (Error & { digest?: string }) | undefined) {
  useEffect(() => {
    if (!error) {
      return;
    }
    console.error(error);
    const body = JSON.stringify({
      message: String(error.message ?? error).slice(0, 1000),
      ...(error.digest ? { digest: error.digest } : {}),
      path: window.location.pathname,
    });
    fetch('/api/report-error', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }, [error]);
}
