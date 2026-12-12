import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
  icon: LucideIcon;
  title: string;
  body?: string;
  /** Usually a small Secondary button, e.g. "Find a stock" */
  action?: ReactNode;
  className?: string;
};

/**
 * Figma part "Empty state": nothing to show yet, not an error
 * (empty watchlist, no holdings, no alerts, no news, no search results).
 */
export function EmptyState({ icon: Icon, title, body, action, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-4 py-8 text-center', className)}>
      <span className="flex size-11 items-center justify-center rounded-full bg-info text-link">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      {body && <p className="max-w-sm text-note text-muted-foreground">{body}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
