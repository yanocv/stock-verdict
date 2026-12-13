import { cn } from '@/lib/utils';
import { SPARK_HEIGHT, SPARK_WIDTH } from '../constants';
import { sparkPath } from '../utils';

/** Recent closes as a line, green when the last day rose and red when it fell; decoration only */
export function Sparkline({ values, changePct, className }: { values: readonly number[]; changePct: number; className?: string }) {
  const tone = changePct > 0 ? 'text-up' : changePct < 0 ? 'text-down' : 'text-muted-foreground';
  return (
    <svg
      viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
      width={SPARK_WIDTH}
      height={SPARK_HEIGHT}
      className={cn('shrink-0 overflow-visible', tone, className)}
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={sparkPath(values, SPARK_WIDTH, SPARK_HEIGHT, 1.5)} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
