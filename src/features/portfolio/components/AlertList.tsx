'use client';

import { useTranslations } from 'next-intl';
import { Bell } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { StoredAlert } from '@/lib/db/portfolioStore';
import type { CheckAlertType } from '@/lib/portfolio/dailyCheck';
import { formatDateTime, formatMoney } from '@/utils/format';

const MESSAGE_KEY: Record<CheckAlertType, string> = {
  'stop-loss': 'alertStopLoss',
  'take-profit-1': 'alertTakeProfit1',
  'take-profit-2': 'alertTakeProfit2',
  'trailing-stop': 'alertTrailingStop',
  'verdict-change': 'alertVerdictChange',
};

interface Props {
  alerts: StoredAlert[];
  /** Currency per ticker, from the positions */
  currencyOf: (ticker: string) => string;
  onMarkRead: (id: number) => void;
  onMarkAllRead: () => void;
}

/** Alerts worded as the user's own rules, never "sell" (FIEA). */
export function AlertList({ alerts, currencyOf, onMarkRead, onMarkAllRead }: Props) {
  const t = useTranslations('common');
  const unread = alerts.filter((a) => a.readAt === null).length;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="w-4 h-4" />
          {t('pfAlerts')} {unread > 0 && <span className="text-xs font-normal text-muted-foreground">({unread})</span>}
        </CardTitle>
        {unread > 0 && (
          <Button variant="ghost" size="sm" onClick={onMarkAllRead}>
            {t('pfMarkAllRead')}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('pfNoAlerts')}</p>
        ) : (
          <ul className="space-y-2">
            {alerts.map((a) => {
              const cur = currencyOf(a.ticker);
              return (
                <li key={a.id} className={`flex items-start justify-between gap-3 text-sm ${a.readAt ? 'text-muted-foreground' : ''}`}>
                  <div>
                    <p>
                      {t(MESSAGE_KEY[a.type], {
                        ticker: a.ticker,
                        price: formatMoney(a.price, cur),
                        level: formatMoney(a.level, cur),
                        shares: a.shares ?? 0,
                        from: a.fromVerdict ?? '',
                        to: a.toVerdict ?? '',
                        weekOf: a.weekOf ?? 'none',
                      })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(a.triggeredAt)}
                    </p>
                  </div>
                  {a.readAt === null && (
                    <Button variant="ghost" size="sm" onClick={() => onMarkRead(a.id)}>
                      {t('pfMarkRead')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
