'use client';

import Link from 'next/link';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { usePortfolio, usePortfolioActions } from '@/features/portfolio/hooks/usePortfolio';
import { PositionsTable } from '@/features/portfolio/components/PositionsTable';
import { AddPositionForm } from '@/features/portfolio/components/AddPositionForm';
import { AlertList } from '@/features/portfolio/components/AlertList';
import { RulesEditor } from '@/features/portfolio/components/RulesEditor';
import { RiskCard } from '@/features/portfolio/components/RiskCard';

/** Portfolio page (ENGINE_SPEC 5b step 2, CALCULATIONS §11): fetches, then cards render. */
export default function PortfolioPage() {
  const t = useTranslations('common');
  const { data, isLoading, error } = usePortfolio();
  const actions = usePortfolioActions();
  const check = actions.runCheck;
  const currencyOf = (ticker: string) =>
    data?.positions.find((p) => p.ticker === ticker)?.currency ?? (ticker.endsWith('.T') ? 'JPY' : 'USD');

  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8 gap-6">
      <header className="flex flex-col items-center gap-2 text-center w-full max-w-5xl pt-8">
        <h1 className="text-3xl font-bold tracking-tight">{t('pfTitle')}</h1>
        <p className="text-muted-foreground text-sm max-w-xl">{t('pfSubtitle')}</p>
        <p className="text-xs text-muted-foreground">{t('pfLocalOnly')}</p>
        <Link href="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" />
          {t('pfBack')}
        </Link>
      </header>

      <div className="w-full max-w-5xl flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => check.mutate()} disabled={check.isPending || !data} className="gap-2">
            {check.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {check.isPending ? t('pfChecking') : t('pfCheckNow')}
          </Button>
          {check.data && (
            <span className="text-sm text-muted-foreground">
              {t('pfCheckResult', { checked: check.data.summary.checked, alerts: check.data.summary.alerts.length })}
              {check.data.summary.noPrice.length > 0 && ` · ${t('pfNoPrice', { tickers: check.data.summary.noPrice.join(', ') })}`}
            </span>
          )}
          {check.error && <span className="text-sm text-red-500">{check.error.message}</span>}
          {!check.data && data?.autoCheck && (
            <span className="text-sm text-muted-foreground">
              {t('pfAutoChecked', { checked: data.autoCheck.checked, alerts: data.autoCheck.alerts.length })}
            </span>
          )}
        </div>
        {data && (
          <p className="text-xs text-muted-foreground -mt-4">
            {data.lastCheck
              ? t('pfLastChecked', {
                  time: new Date(data.lastCheck.checkedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
                  how: t(data.lastCheck.trigger === 'auto' ? 'pfCheckAuto' : 'pfCheckManual'),
                })
              : t('pfNeverChecked')}
          </p>
        )}

        {isLoading && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />}
        {error && <p className="text-sm text-red-500">{t('pfError', { message: error.message })}</p>}

        {data && (
          <>
            <AlertList
              alerts={data.alerts}
              currencyOf={currencyOf}
              onMarkRead={(id) => actions.markRead.mutate({ id })}
              onMarkAllRead={() => actions.markRead.mutate({ all: true })}
            />
            <PositionsTable positions={data.positions} salePending={actions.recordSale.isPending} onSale={(s) => actions.recordSale.mutate(s)} />
            {actions.recordSale.error && <p className="text-sm text-red-500">{actions.recordSale.error.message}</p>}
            <RiskCard
              key={data.cashJpy}
              risk={data.risk}
              rules={data.rules}
              usdJpy={data.usdJpy}
              cashPending={actions.saveCash.isPending}
              onSaveCash={(c) => actions.saveCash.mutate(c)}
            />
            <AddPositionForm
              pending={actions.addPosition.isPending}
              error={actions.addPosition.error?.message ?? null}
              onAdd={(p) => actions.addPosition.mutate(p)}
            />
            <RulesEditor key={JSON.stringify(data.rules)} rules={data.rules} pending={actions.saveRules.isPending} onSave={(r) => actions.saveRules.mutate(r)} />
          </>
        )}
        <p className="text-xs text-muted-foreground text-center">{t('pfDisclaimer')}</p>
      </div>
    </div>
  );
}
