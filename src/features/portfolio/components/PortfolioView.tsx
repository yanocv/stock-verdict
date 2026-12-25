'use client';

import { useTranslations } from 'next-intl';
import { ErrorText, LoadingSpinner } from '@/components/common/StatusMessage';
import { usePortfolio, usePortfolioActions } from '../hooks/usePortfolio';
import { CheckBar } from './CheckBar';
import { AlertList } from './AlertList';
import { PositionsTable } from './PositionsTable';
import { RiskCard } from './RiskCard';
import { VsIndexCard } from './VsIndexCard';
import { AddPositionForm } from './AddPositionForm';
import { RulesEditor } from './RulesEditor';

/** Fetches the portfolio once and hands each card its slice and its action (CALCULATIONS §11) */
export function PortfolioView() {
  const t = useTranslations('common');
  const { data, isLoading, error } = usePortfolio();
  const actions = usePortfolioActions();
  const currencyOf = (ticker: string) =>
    data?.positions.find((p) => p.ticker === ticker)?.currency ?? (ticker.endsWith('.T') ? 'JPY' : 'USD');

  return (
    <>
      <CheckBar data={data} check={actions.runCheck} />
      {isLoading && <LoadingSpinner />}
      {error && <ErrorText>{t('pfError', { message: error.message })}</ErrorText>}
      {data && (
        <>
          <AlertList
            alerts={data.alerts}
            currencyOf={currencyOf}
            onMarkRead={(id) => actions.markRead.mutate({ id })}
            onMarkAllRead={() => actions.markRead.mutate({ all: true })}
          />
          <PositionsTable positions={data.positions} salePending={actions.recordSale.isPending} onSale={(s) => actions.recordSale.mutate(s)} />
          {actions.recordSale.error && <ErrorText>{actions.recordSale.error.message}</ErrorText>}
          <RiskCard
            key={data.cashJpy}
            risk={data.risk}
            rules={data.rules}
            usdJpy={data.usdJpy}
            cashPending={actions.saveCash.isPending}
            onSaveCash={(c) => actions.saveCash.mutate(c)}
          />
          <VsIndexCard vs={data.vsIndex} />
          <AddPositionForm
            pending={actions.addPosition.isPending}
            error={actions.addPosition.error?.message ?? null}
            onAdd={(p) => actions.addPosition.mutate(p)}
          />
          <RulesEditor key={JSON.stringify(data.rules)} rules={data.rules} pending={actions.saveRules.isPending} onSave={(r) => actions.saveRules.mutate(r)} />
        </>
      )}
      <p className="text-xs text-muted-foreground text-center">{t('pfDisclaimer')}</p>
    </>
  );
}
