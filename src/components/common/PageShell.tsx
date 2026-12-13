import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * The frame every page shares: the page padding (32 px desktop, 16 px mobile)
 * and a width that grows to 1,680 px, then stays centred (05 Design §2).
 */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto flex w-full max-w-content flex-col gap-6 px-page-mobile py-6 md:px-page md:py-8', className)}>{children}</div>;
}
