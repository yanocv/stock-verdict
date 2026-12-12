'use client';

import { useLinkStatus } from 'next/link';
import { useIsFetching } from '@tanstack/react-query';
import { cn } from '@/lib/utils';

/** Figma part "Progress bar": thin bar, full width; moves while loading */
export function ProgressBar({ className }: { className?: string }) {
  return (
    <div role="progressbar" aria-busy="true" className={cn('h-[3px] w-full overflow-hidden bg-info', className)}>
      <div className="h-full w-2/5 animate-loading-bar bg-primary" />
    </div>
  );
}

/** Pinned just under the header (desktop 64, mobile 56) */
const UNDER_HEADER = 'fixed inset-x-0 top-header-mobile z-40 md:top-header';

/**
 * Bar under the header while data loads for the first time (a stock check,
 * a page's data). Background refreshes don't show it.
 */
export function LoadingBar() {
  const loading = useIsFetching({ predicate: (q) => q.state.data === undefined }) > 0;
  return loading ? <ProgressBar className={UNDER_HEADER} /> : null;
}

/** Put inside a <Link>: shows the bar while that link's page is loading */
export function LinkPendingBar() {
  const { pending } = useLinkStatus();
  return pending ? <ProgressBar className={UNDER_HEADER} /> : null;
}
