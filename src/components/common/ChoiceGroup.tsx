'use client';

import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Option<T extends string> = { value: T; label: string; icon?: LucideIcon };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Name of the group for screen readers */
  label: string;
  className?: string;
};

/**
 * Figma part "Segmented control": one option chosen out of a few
 * (language, chart range, account type, market, statement period).
 */
export function ChoiceGroup<T extends string>({ options, value, onChange, label, className }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex w-fit flex-wrap gap-0.5 rounded-md bg-subtle p-[3px]', className)}>
      {options.map((o) => (
        <Button
          key={o.value}
          type="button"
          variant="segment"
          size="segment"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <o.icon aria-hidden />}
          {o.label}
        </Button>
      ))}
    </div>
  );
}
