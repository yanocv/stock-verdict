import type { ReactNode } from 'react';
import { FileText, History, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Figma part "Data badge": marks anything that is not live.
 * saved: live data failed, the last saved check is shown;
 * sample: public demo data; settings: the member's own rules made this verdict.
 */
const TYPE: Record<'saved' | 'sample' | 'settings', { icon: LucideIcon; className: string }> = {
  saved: { icon: History, className: 'border-dashed border-border-strong bg-card text-subtle-foreground' },
  sample: { icon: FileText, className: 'border-dashed border-border-strong bg-card text-subtle-foreground' },
  settings: { icon: SlidersHorizontal, className: 'border-info-border bg-info text-info-foreground' },
};

export type DataBadgeType = keyof typeof TYPE;

export function DataBadge({ type, children, className }: { type: DataBadgeType; children: ReactNode; className?: string }) {
  const { icon: Icon, className: tone } = TYPE[type];
  return (
    <span className={cn('inline-flex w-fit items-center gap-1.5 rounded-sm border px-2 py-[3px] text-caption', tone, className)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {children}
    </span>
  );
}
