import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const WIDTH = {
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  xl: 'max-w-5xl',
} as const;

/** The frame every sub-page shares: centred column, page padding, one width */
export function PageShell({ width = 'lg', children }: { width?: keyof typeof WIDTH; children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8">
      <div className={cn('w-full flex flex-col gap-6', WIDTH[width])}>{children}</div>
    </div>
  );
}
