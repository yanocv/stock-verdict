'use client';

import { useEffect } from 'react';
import './globals.css';
import Providers from './providers';
import { bodyClassName } from './fonts';
import { ErrorScreen } from '@/components/common/ErrorScreen';
import { applySavedTheme } from '@/hooks/useTheme';

/**
 * The root layout itself crashed. This replaces it, so it brings its own <html>, <body>,
 * styles, fonts and providers (translations). No metadata export here; <title> instead.
 */
export default function GlobalError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  // This <html> replaces the root one, so the saved theme is applied again
  useEffect(applySavedTheme, []);
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${bodyClassName} flex min-h-screen flex-col`}>
        <title>KabuCheck</title>
        <Providers>
          <ErrorScreen error={error} retry={unstable_retry} />
        </Providers>
      </body>
    </html>
  );
}
