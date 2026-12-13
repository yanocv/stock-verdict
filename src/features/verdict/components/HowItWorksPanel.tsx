'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { formatWeight } from '@/utils/format';
import { lensInfo, SCORE_DIMENSIONS } from '../constants';
import { useVerdictWord } from './VerdictBadge';

const { buyMin, avoidMax } = DEFAULT_ENGINE_PARAMS.verdict;

/** A name in bold, then what it means */
type NamedItem = { name: string; descKey: string };

const LENSES: NamedItem[] = [
  { name: lensInfo('buffett').short, descKey: 'howLensBuffett' },
  { name: lensInfo('graham').short, descKey: 'howLensGraham' },
  { name: lensInfo('lynch').short, descKey: 'howLensLynch' },
];

const MACRO_SIGNALS: NamedItem[] = [
  { name: 'VIX', descKey: 'howMacroVix' },
  { name: 'S&P 500', descKey: 'howMacroSp' },
  { name: 'USD/JPY', descKey: 'howMacroFx' },
];

/** Fair value models: the name is translated too (グレアム数 …) */
const MODELS: { nameKey: string; descKey: string }[] = [
  { nameKey: 'howModelDcfName', descKey: 'howModelDcf' },
  { nameKey: 'howModelGrahamName', descKey: 'howModelGraham' },
  { nameKey: 'howModelLynchName', descKey: 'howModelLynch' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-semibold mb-1">{title}</h3>
      {children}
    </section>
  );
}

function NamedList({ items }: { items: { name: string; desc: string }[] }) {
  return (
    <ul className="space-y-1.5 text-muted-foreground">
      {items.map((i) => (
        <li key={i.name}>
          <span className="font-medium text-foreground">{i.name}</span> — {i.desc}
        </li>
      ))}
    </ul>
  );
}

export function HowItWorksPanel() {
  const t = useTranslations('common');
  const word = useVerdictWord();
  const named = (items: NamedItem[]) => items.map((i) => ({ name: i.name, desc: t(i.descKey) }));

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Info className="h-4 w-4" />
          {t('howTitle')}
        </CardTitle>
        <Button asChild variant="link" className="h-auto p-0 font-semibold">
          <Link href={ROUTES.HOW_IT_WORKS}>
            {t('howOpenFull')}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        <Section title={t('howOverallTitle')}>
          <p className="text-muted-foreground">{t('howOverallIntro', { n: SCORE_DIMENSIONS.length })}</p>
          <Table className="mt-2 text-xs">
            <TableHeader>
              <TableRow>
                <TableHead>{t('howColDimension')}</TableHead>
                <TableHead className="text-right">{t('howColWeight')}</TableHead>
                <TableHead>{t('howColMeasures')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-muted-foreground">
              {SCORE_DIMENSIONS.map((d) => (
                <TableRow key={d.key}>
                  <TableCell className="font-medium text-foreground">{t(d.labelKey)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatWeight(d.weight)}</TableCell>
                  <TableCell>{t(d.descKey)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>

        <Section title={t('howThresholdsTitle')}>
          <div className="flex gap-4 flex-wrap">
            <Badge variant="buy">{word('BUY')} &gt; {buyMin.toFixed(1)}</Badge>
            <Badge variant="wait">{word('WAIT')} {avoidMax.toFixed(1)}–{buyMin.toFixed(1)}</Badge>
            <Badge variant="avoid">{word('AVOID')} &lt; {avoidMax.toFixed(1)}</Badge>
          </div>
        </Section>

        <Section title={t('howLensesTitle')}>
          <p className="text-muted-foreground mb-2">{t('howLensesIntro')}</p>
          <NamedList items={named(LENSES)} />
        </Section>

        <Section title={t('howModelsTitle')}>
          <NamedList items={MODELS.map((m) => ({ name: t(m.nameKey), desc: t(m.descKey) }))} />
        </Section>

        <Section title={t('howMacroTitle')}>
          <p className="text-muted-foreground mb-1">{t('howMacroIntro')}</p>
          <NamedList items={named(MACRO_SIGNALS)} />
        </Section>

        <Section title={t('howNewsTitle')}>
          <p className="text-muted-foreground">{t('howNewsBody')}</p>
        </Section>

        <section className="border-t pt-3">
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-warning" aria-hidden />
            <span>
              <span className="font-medium">{t('howDisclaimerLabel')}</span> {t('howDisclaimerBody')}
            </span>
          </p>
        </section>
      </CardContent>
    </Card>
  );
}
