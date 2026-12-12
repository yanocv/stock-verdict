'use client';

import { useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function AINarrativeCard({ narrative }: { narrative: string }) {
  const t = useTranslations('common');
  return (
    <Card className="border-violet-200 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2 text-violet-700 dark:text-violet-400">
          <Sparkles className="h-4 w-4" />
          {t('aiAnalysisTitle')}
          <span className="ml-auto text-[10px] font-normal text-muted-foreground">{t('aiAnalysisBy')}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed text-foreground">{narrative}</p>
      </CardContent>
    </Card>
  );
}
