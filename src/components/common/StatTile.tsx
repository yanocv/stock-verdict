import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  label: ReactNode;
  value: ReactNode;
  /** Stronger background for the main figure of a row */
  highlight?: boolean;
  valueClassName?: string;
};

/** A figure in a small shaded box, label above (rows of 3–4 on the verdict cards) */
export function StatTile({ label, value, highlight, valueClassName }: Props) {
  return (
    <div className={cn('rounded-md p-2 text-center', highlight ? 'bg-primary/10' : 'bg-muted/50')}>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={cn(highlight ? 'font-semibold' : 'font-medium', valueClassName)}>{value}</div>
    </div>
  );
}
