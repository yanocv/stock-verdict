'use client';

import type { ReactNode } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * One step: number and title, the plain explanation and (when "Show
 * formulas" is on) the formula box on the left; the worked example on the
 * right from 1,280 px, under it below that
 */
export function StepSection({ id, n, title, body, formula, example }: {
  id: string;
  n: number;
  title: string;
  body: ReactNode;
  /** Null when "Show formulas" is off */
  formula: ReactNode | null;
  example: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-[calc(var(--spacing-header)+24px)] grid-cols-1 gap-5 border-t pt-6 xl:grid-cols-2 xl:gap-6">
      <div className="flex min-w-0 flex-col gap-3">
        <h2 id={`${id}-title`} className="flex items-center gap-3 text-heading">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-info text-caption font-semibold text-info-foreground">{n}</span>
          {title}
        </h2>
        <div className="flex flex-col gap-2 text-body text-muted-foreground">{body}</div>
        {formula}
      </div>
      <div className="min-w-0">{example}</div>
    </section>
  );
}

/** The formula box: monospace lines on a quiet background */
export function FormulaBox({ lines }: { lines: string[] }) {
  return (
    <div data-testid="formula-box" className="overflow-x-auto rounded-md border bg-muted px-4 py-3 font-mono text-caption leading-6 text-foreground">
      {lines.map((line) => (
        <p key={line} className="whitespace-pre-wrap">{line}</p>
      ))}
    </div>
  );
}

/** The worked-example card: a label and a dated tag on top, then rows */
export function ExampleCard({ label, title, tag, children }: { label: string; title?: string; tag?: string | null; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 px-5 py-4">
      <div className="flex items-start justify-between gap-3 border-b pb-3">
        <p className="min-w-0 text-caption font-semibold text-subtle-foreground">
          <span className="uppercase tracking-wide">{label}</span>
          {title && <> · {title}</>}
        </p>
        {tag && <span className="shrink-0 whitespace-nowrap rounded-sm border bg-background px-2 py-0.5 text-caption font-semibold text-muted-foreground">{tag}</span>}
      </div>
      <dl className="flex flex-col">{children}</dl>
    </Card>
  );
}

/** One row of an example: label left, value right; `tone` colours the value */
export function ExampleRow({ label, value, tone, sub }: { label: ReactNode; value: ReactNode; tone?: 'down' | 'up'; sub?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2.5 last:border-b-0 text-note">
      <dt className="min-w-0 flex-1 text-muted-foreground">
        {label}
        {sub && <span className="block text-caption text-subtle-foreground">{sub}</span>}
      </dt>
      <dd className={cn('max-w-[60%] shrink-0 text-right font-semibold tabular-nums', tone === 'down' && 'text-down', tone === 'up' && 'text-up')}>{value}</dd>
    </div>
  );
}

/** A check that passed or failed, with its detail on the right */
export function CheckRow({ passed, label, detail }: { passed: boolean; label: string; detail: string }) {
  const t = useTranslations('common');
  const Icon = passed ? CheckCircle2 : XCircle;
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2.5 text-note">
      <dt className="flex min-w-0 items-start gap-2">
        <Icon className={cn('mt-0.5 size-4 shrink-0', passed ? 'text-up' : 'text-down')} aria-hidden />
        <span>
          {label}
          <span className="sr-only"> ({passed ? t('hiwPassed') : t('hiwFailed')})</span>
        </span>
      </dt>
      <dd className="shrink-0 text-right text-caption text-subtle-foreground tabular-nums">{detail}</dd>
    </div>
  );
}
