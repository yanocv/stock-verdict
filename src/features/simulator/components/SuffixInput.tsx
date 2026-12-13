'use client';

import { Input } from '@/components/ui/input';

/** A number field with its unit inside on the right (¥, $, shares) */
export function SuffixInput({ id, value, onChange, suffix, step = 'any' }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  step?: string;
}) {
  return (
    <div className="relative">
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-16 tabular-nums"
      />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-note text-subtle-foreground" aria-hidden>
        {suffix}
      </span>
    </div>
  );
}
