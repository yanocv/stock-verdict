import { cn } from '@/lib/utils';
import { formatSignedRatio, signClass } from '@/utils/format';

/** A ratio as a signed percent, green for a gain and red for a loss: +12.3% */
export function SignedRatio({ value, className }: { value: number | null | undefined; className?: string }) {
  return <span className={cn(signClass(value), className)}>{formatSignedRatio(value)}</span>;
}
