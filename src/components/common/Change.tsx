import { cn } from '@/lib/utils';
import { formatSignedPercent, signClass } from '@/utils/format';

/**
 * Figma part "Change": a change in percent, always signed. + green up,
 * − red down (real minus sign), 0.0% grey when flat.
 */
export function Change({ percent, digits = 1, className }: { percent: number | null | undefined; digits?: number; className?: string }) {
  // Colour by the shown value, so +0.04% shown as 0.0% stays grey
  const shown = percent == null ? percent : Number(percent.toFixed(digits));
  return <span className={cn('font-semibold tabular-nums', signClass(shown), className)}>{formatSignedPercent(percent, digits)}</span>;
}
