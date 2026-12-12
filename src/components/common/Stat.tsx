import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  label: ReactNode;
  value: ReactNode;
  /** Small text after the value, e.g. a share in brackets */
  note?: ReactNode;
  className?: string;
};

/** A small figure with its label above it */
export function Stat({ label, value, note, className }: Props) {
  return (
    <div className={className}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('font-semibold')}>
        {value}
        {note != null && <span className="ml-1 text-xs font-normal text-muted-foreground">{note}</span>}
      </p>
    </div>
  );
}
