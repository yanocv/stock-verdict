import { cn } from "@/lib/utils";

/**
 * Figma part "Skeleton": loading placeholder with a soft shimmer. Size it to
 * the content that will appear (text 14 high, title 24, block, circle).
 * Header and menu never show skeletons.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("animate-shimmer rounded-sm bg-skeleton", className)} {...props} />;
}

export { Skeleton };
