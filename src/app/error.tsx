'use client';

import { ErrorScreen } from '@/components/common/ErrorScreen';

/** An error in any page or nested layout: full-screen message with Retry (there is no shared header yet) */
export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ErrorScreen error={error} retry={unstable_retry} />;
}
