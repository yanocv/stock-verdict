'use client';

import { useEffect } from 'react';

/**
 * Reports an error caught by an error boundary. Console only for now;
 * the one place to plug in an error-tracking service later.
 */
export function useReportError(error: (Error & { digest?: string }) | undefined) {
  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);
}
