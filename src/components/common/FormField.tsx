import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type Props = {
  /** Same id as the control inside, so clicking the label focuses it */
  id: string;
  label: ReactNode;
  className?: string;
  children: ReactNode;
};

/** A label above one form control (Input, Select …) */
export function FormField({ id, label, className, children }: Props) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
