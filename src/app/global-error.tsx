'use client';

import './globals.css';
import Providers from './providers';
import { bodyClassName } from './fonts';
import { ErrorScreen } from '@/components/common/ErrorScreen';

/**
 * The root layout itself crashed. This replaces it, so it brings its own <html>, <body>,
 * styles, fonts and providers (translations). No metadata export here; <title> instead.
 */
export default function GlobalError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="en">
      <body className={bodyClassName}>
        <title>KabuCheck</title>
        <Providers>
          <ErrorScreen error={error} retry={unstable_retry} />
        </Providers>
      </body>
    </html>
  );
}
