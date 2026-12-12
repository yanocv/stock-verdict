import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { DASH } from '@/utils/format';

/** Label on the left, value on the right; a dash when there is no value */
export function InfoRow({ label, children, className }: { label: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex justify-between items-center gap-3', className)}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{children ?? DASH}</span>
    </div>
  );
}
