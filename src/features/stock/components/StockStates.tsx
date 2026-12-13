'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { SEARCH_INPUT_ID, STOCK_ERRORS } from '../constants';
import type { StockErrorKind } from '../utils';

/**
 * Home, Checking (Figma 01 Home): under the search while the analysis runs
 * (about 10–20 s). The button spins and the loading bar runs under the header.
 */
export function CheckingNote({ name }: { name: string }) {
  const t = useTranslations('common');
  return (
    <p className="text-note text-muted-foreground" aria-live="polite">
      {/* "SoftBank Group Corp." + "…" would read "Corp.…" */}
      {t('searchCheckingNote', { name: name.replace(/\.$/, '') })}
    </p>
  );
}

/**
 * The check failed: the designed state for why (STOCK_ERRORS), in the user's
 * language; the raw error never reaches the screen. `start`: under the Home
 * search at its width and left edge. `center`: the whole stock check page
 * (opened from a link or the header search); "Search again" goes to Home.
 */
export function StockErrorState({ kind, query, onRetry, align = 'start' }: { kind: StockErrorKind; query: string; onRetry: () => void; align?: 'start' | 'center' }) {
  const t = useTranslations('common');
  const state = STOCK_ERRORS[kind];
  // The first button is the main one (Primary), the rest Outline
  const button = (action: (typeof state.actions)[number], primary: boolean) => {
    const variant = primary ? 'default' : 'outline';
    if (action === 'screener') {
      return (
        <Button key={action} size="sm" variant={variant} asChild>
          <Link href={ROUTES.SCREENER}>{t('stockErrOpenScreener')}</Link>
        </Button>
      );
    }
    if (action === 'searchAgain' && align === 'center') {
      return (
        <Button key={action} size="sm" variant={variant} asChild>
          <Link href={ROUTES.HOME}>{t('stockErrSearchAgain')}</Link>
        </Button>
      );
    }
    const onClick = action === 'retry' ? onRetry : () => document.getElementById(SEARCH_INPUT_ID)?.focus();
    return (
      <Button key={action} size="sm" variant={variant} onClick={onClick}>
        {t(action === 'retry' ? 'errorPageRetry' : 'stockErrSearchAgain')}
      </Button>
    );
  };
  const centered = align === 'center';
  return (
    <div role="alert" className={centered ? 'w-full' : 'w-full max-w-[700px] rounded-lg border bg-card p-5'}>
      <ErrorState
        align={align}
        headingLevel={centered ? 'h1' : 'h2'}
        tone={state.tone}
        icon={state.icon}
        code={t(state.codeKey)}
        title={t(state.titleKey, { query })}
        body={t(state.bodyKey)}
        actions={state.actions.map((a, i) => button(a, i === 0))}
      />
    </div>
  );
}
