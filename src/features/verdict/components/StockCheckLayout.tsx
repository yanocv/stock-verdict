import type { ReactNode } from 'react';

/**
 * Two columns from 1,024 px (Figma 01, Stock check · wide): main column and a
 * 440 px verdict panel on the right that stays in view while scrolling (24 px
 * under the sticky header). Below 1,024 px the panel comes first, on top.
 */
export function StockCheckLayout({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start">
      <aside className="flex min-w-0 flex-col lg:sticky lg:top-[calc(var(--spacing-header)+24px)] lg:col-start-2 lg:row-start-1">
        {panel}
      </aside>
      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">{children}</div>
    </div>
  );
}
