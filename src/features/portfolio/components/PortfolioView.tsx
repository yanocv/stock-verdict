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
import { portfolioErrorMessage } from '../utils';

/** Fetches the portfolio once and hands each card its slice and its action (CALCULATIONS §11) */
export function PortfolioView() {
  const t = useTranslations('common');
  const { data, isLoading, error } = usePortfolio();
  const actions = usePortfolioActions();
  // Why a call failed, in the user's language (the API sends codes only)
  const errorText = (err: unknown) => {
    const { key, values } = portfolioErrorMessage(err);
    return t(key, values);
  };
  const currencyOf = (ticker: string) =>
    data?.positions.find((p) => p.ticker === ticker)?.currency ?? (ticker.endsWith('.T') ? 'JPY' : 'USD');

  return (
    <>
      <CheckBar data={data} check={actions.runCheck} />
      {isLoading && <LoadingSpinner />}
      {error && <ErrorText>{t('pfError', { message: errorText(error) })}</ErrorText>}
      {data && (
        <>
          <AlertList
            alerts={data.alerts}
            currencyOf={currencyOf}
            onMarkRead={(id) => actions.markRead.mutate({ id })}
            onMarkAllRead={() => actions.markRead.mutate({ all: true })}
          />
          {actions.markRead.error && <ErrorText>{errorText(actions.markRead.error)}</ErrorText>}
          <PositionsTable positions={data.positions} salePending={actions.recordSale.isPending} onSale={(s) => actions.recordSale.mutate(s)} />
          {actions.recordSale.error && <ErrorText>{errorText(actions.recordSale.error)}</ErrorText>}
          <RiskCard
            key={data.cashJpy}
            risk={data.risk}
            rules={data.rules}
            usdJpy={data.usdJpy}
            cashPending={actions.saveCash.isPending}
            onSaveCash={(c) => actions.saveCash.mutate(c)}
          />
          {actions.saveCash.error && <ErrorText>{errorText(actions.saveCash.error)}</ErrorText>}
          <VsIndexCard vs={data.vsIndex} />
          <AddPositionForm
            pending={actions.addPosition.isPending}
            error={actions.addPosition.error ? errorText(actions.addPosition.error) : null}
            onAdd={(p) => actions.addPosition.mutate(p)}
          />
          <RulesEditor key={JSON.stringify(data.rules)} rules={data.rules} pending={actions.saveRules.isPending} onSave={(r) => actions.saveRules.mutate(r)} />
          {actions.saveRules.error && <ErrorText>{errorText(actions.saveRules.error)}</ErrorText>}
        </>
      )}
      <p className="text-xs text-muted-foreground text-center">{t('pfDisclaimer')}</p>
    </>
  );
}
