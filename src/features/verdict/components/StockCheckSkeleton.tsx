import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StockCheckLayout } from './StockCheckLayout';

/**
 * Stock check, Loading (Figma 01): the page's shape in skeletons while the
 * analysis runs; `note` says what is being checked.
 */
export function StockCheckSkeleton({ note }: { note: ReactNode }) {
  return (
    <div className="flex w-full flex-col gap-4" aria-busy="true">
      {note}
      <StockCheckLayout
        panel={
          <Card className="flex flex-col gap-5 p-5 md:p-6">
            <div className="flex items-center gap-4">
              <Skeleton className="h-10 w-24 rounded-md" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full rounded-full" />
            <div className="grid grid-cols-3 gap-3">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-10 w-full rounded-md" />
          </Card>
        }
      >
        <Card className="flex flex-col gap-5 p-5 md:p-6">
          <div className="flex flex-wrap justify-between gap-4">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-3.5 w-72 max-w-full" />
            </div>
            <div className="flex flex-col items-end gap-2">
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3.5 w-48" />
            </div>
          </div>
          <Skeleton className="h-[220px] w-full md:h-[280px]" />
        </Card>
        <Skeleton className="h-8 w-96 max-w-full rounded-md" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      </StockCheckLayout>
    </div>
  );
}
