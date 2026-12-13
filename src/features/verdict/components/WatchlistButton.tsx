'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Bookmark, BookmarkCheck, DollarSign, Pencil, Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/common/FormField';
import { cn } from '@/lib/utils';
import { WATCHLIST_TAGS } from '../constants';
import { useWatchlist, type WatchlistEntry, type WatchlistTag } from '../hooks/useWatchlist';

const toPrice = (s: string) => (s ? parseFloat(s) : null);

/**
 * Add to watchlist on the verdict panel. Until accounts exist (#32) the list
 * lives in this browser (localStorage, `useWatchlist`); once added, the pencil
 * opens tags, price targets and notes.
 */
export function WatchlistButton({ ticker, name, className }: { ticker: string; name: string; className?: string }) {
  const t = useTranslations('common');
  const id = useId();
  const { has, add, remove, update, entries } = useWatchlist();
  const isWatched = has(ticker);
  const entry = entries.find((e) => e.ticker === ticker);

  const [showPanel, setShowPanel] = useState(false);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [tags, setTags] = useState<WatchlistTag[]>(entry?.tags ?? []);
  const [buyPrice, setBuyPrice] = useState(entry?.targetBuyPrice?.toString() ?? '');
  const [sellPrice, setSellPrice] = useState(entry?.targetSellPrice?.toString() ?? '');
  const fields = { notes, tags, targetBuyPrice: toPrice(buyPrice), targetSellPrice: toPrice(sellPrice) };

  function handleToggle() {
    if (isWatched) {
      remove(ticker);
      setShowPanel(false);
    } else {
      const newEntry: Omit<WatchlistEntry, 'addedAt'> = { ticker, name, ...fields };
      add(newEntry);
      setShowPanel(true);
    }
  }

  function handleSave() {
    update(ticker, fields);
    setShowPanel(false);
  }

  function toggleTag(tag: WatchlistTag) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  }

  const prices = [
    { key: 'buy', labelKey: 'wlBuyBelow', value: buyPrice, set: setBuyPrice, example: 150 },
    { key: 'sell', labelKey: 'wlSellAbove', value: sellPrice, set: setSellPrice, example: 200 },
  ];

  return (
    <div className={cn('relative flex gap-2', className)}>
      <Button variant={isWatched ? 'default' : 'outline'} size="lg" onClick={handleToggle} aria-pressed={isWatched} className="flex-1">
        {isWatched ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
        {t(isWatched ? 'wlWatching' : 'panelAddWatchlist')}
      </Button>

      {/* Tags, targets and notes once the stock is on the list */}
      {isWatched && (
        <Button variant="outline" size="icon" className="size-control-l" onClick={() => setShowPanel((o) => !o)} aria-label={t('wlEdit')} aria-expanded={showPanel}>
          <Pencil aria-hidden />
        </Button>
      )}

      {/* Edit panel, shown after adding: opens upwards (the panel stays in view, so below could sit off screen) and to the right (stays on a 390 px screen) */}
      {showPanel && isWatched && (
        <div className="absolute bottom-full left-0 z-50 mb-2 w-72 max-w-[calc(100vw-32px)] space-y-3 rounded-lg border bg-card p-4 shadow-popover">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{t('wlPanelTitle', { ticker })}</span>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowPanel(false)} aria-label={t('close')}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div role="group" aria-label={t('wlTags')}>
            <p className="flex items-center gap-1 text-xs text-muted-foreground mb-1.5">
              <Tag className="h-3 w-3" /> {t('wlTags')}
            </p>
            <div className="flex flex-wrap gap-1">
              {WATCHLIST_TAGS.map(({ tag, labelKey }) => (
                <Button
                  key={tag}
                  type="button"
                  size="sm"
                  variant={tags.includes(tag) ? 'default' : 'outline'}
                  aria-pressed={tags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                  className="h-6 rounded-full px-2 text-[11px]"
                >
                  {t(labelKey)}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground mb-1.5">
              <DollarSign className="h-3 w-3" /> {t('wlPriceTargets')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {prices.map((p) => (
                <FormField key={p.key} id={`${id}-${p.key}`} label={t(p.labelKey)} className="gap-1 [&>label]:text-[10px] [&>label]:text-muted-foreground">
                  <Input
                    id={`${id}-${p.key}`}
                    type="number"
                    value={p.value}
                    onChange={(e) => p.set(e.target.value)}
                    placeholder={t('wlExample', { value: p.example })}
                    className="h-7 text-xs"
                  />
                </FormField>
              ))}
            </div>
          </div>

          <FormField id={`${id}-notes`} label={t('wlNotes')} className="gap-1 [&>label]:text-[10px] [&>label]:text-muted-foreground">
            <Textarea
              id={`${id}-notes`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('wlNotesPlaceholder')}
              rows={2}
              className="min-h-0 text-xs resize-none"
            />
          </FormField>

          <Button size="sm" className="w-full" onClick={handleSave}>
            {t('save')}
          </Button>
        </div>
      )}
    </div>
  );
}
