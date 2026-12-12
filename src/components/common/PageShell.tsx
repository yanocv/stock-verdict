import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The frame every page shares: full width with the page padding
 * (32 px desktop, 16 px mobile; no centred narrow column, 05 Design §2).
 */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex w-full flex-col gap-6 px-page-mobile py-6 md:px-page md:py-8', className)}>{children}</div>;
}
