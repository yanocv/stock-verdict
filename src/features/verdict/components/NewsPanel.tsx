'use client';

import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Newspaper, type LucideIcon } from 'lucide-react';
import type { NewsArticle } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/utils/format';

type Sentiment = NonNullable<NewsArticle['sentiment']>;

/** Headlines without a mood count as neutral */
const moodOf = (a: NewsArticle): Sentiment => a.sentiment ?? 'neutral';

/** Badge, count icon and colour per headline mood */
const SENTIMENT: Record<Sentiment, { labelKey: string; badge: 'buy' | 'wait' | 'avoid'; icon: LucideIcon; className: string }> = {
  positive: { labelKey: 'newsPositive', badge: 'buy', icon: ArrowUp, className: 'text-green-600' },
  negative: { labelKey: 'newsNegative', badge: 'avoid', icon: ArrowDown, className: 'text-red-500' },
  neutral: { labelKey: 'newsNeutral', badge: 'wait', icon: ArrowRight, className: '' },
};

export function NewsPanel({ articles }: { articles: NewsArticle[] }) {
  const t = useTranslations('common');
  if (articles.length === 0) {
    return null;
  }
  const counts = (Object.keys(SENTIMENT) as Sentiment[])
    .map((s) => ({ s, n: articles.filter((a) => moodOf(a) === s).length }))
    .filter(({ n }) => n > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Newspaper className="h-4 w-4" />
          {t('newsTitle')}
          <span className="ml-1 flex items-center gap-2 text-xs font-normal text-muted-foreground">
            {counts.map(({ s, n }) => {
              const Icon = SENTIMENT[s].icon;
              return (
                <span key={s} className={`inline-flex items-center ${SENTIMENT[s].className}`} title={t(SENTIMENT[s].labelKey)}>
                  {n}
                  <Icon className="h-3 w-3" aria-label={t(SENTIMENT[s].labelKey)} />
                </span>
              );
            })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {articles.map((article) => (
          <div key={article.url} className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline flex items-start gap-1 group">
                <span className="leading-snug">{article.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0 mt-0.5 opacity-0 group-hover:opacity-60 transition-opacity" />
              </a>
              <p className="mt-1 text-xs text-muted-foreground">
                {article.source} · {formatDateTime(article.publishedAt)}
              </p>
            </div>
            <Badge variant={SENTIMENT[moodOf(article)].badge} className="shrink-0 text-xs">
              {t(SENTIMENT[moodOf(article)].labelKey)}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
