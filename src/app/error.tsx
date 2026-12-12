'use client';

import { ErrorScreen } from '@/components/common/ErrorScreen';

/** An error in any page or nested layout: Error state with Try again, under the shared header */
export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ErrorScreen error={error} retry={unstable_retry} />;
}
