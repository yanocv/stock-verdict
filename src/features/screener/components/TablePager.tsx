'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/** "Showing 1–25 of 225" with previous / next (Figma 01, Screener · Saved scan) */
export function TablePager({ from, to, count, page, pages, onPage }: { from: number; to: number; count: number; page: number; pages: number; onPage: (page: number) => void }) {
  const t = useTranslations('common');
  return (
    <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
      <span className="text-caption text-subtle-foreground">{t('scrShowing', { from, to, count })}</span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label={t('scrPagePrev')}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="text-note tabular-nums text-muted-foreground">{t('scrPageOf', { page, pages })}</span>
          <Button variant="ghost" size="icon-sm" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label={t('scrPageNext')}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
