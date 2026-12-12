import { cn } from '@/lib/utils';
import { Change } from './Change';

/** A ratio as a signed percent (0.123 → +12.3%), coloured like Change */
export function SignedRatio({ value, className }: { value: number | null | undefined; className?: string }) {
  return <Change percent={value == null ? value : value * 100} className={cn('font-normal', className)} />;
}

