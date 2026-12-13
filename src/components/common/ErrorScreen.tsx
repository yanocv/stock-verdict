'use client';

import { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { ERROR_SCREENS, type ErrorScreenAction, type ErrorScreenKind } from '@/constants/errorScreens';
import { LOGIN_HREF, ROUTES } from '@/constants/routes';
import { useOnline } from '@/hooks/useOnline';
import { useReportError } from '@/hooks/useReportError';
import { errorScreenKind } from '@/utils/errorScreen';
import { ErrorState } from './ErrorState';
import { PageShell } from './PageShell';

type Props = {
  /** The case to show; without it, worked out from `error` and the connection (`errorScreenKind`) */
  kind?: ErrorScreenKind;
  error?: Error & { digest?: string };
  /** Try the page again (the error boundary's retry); without it, Try again reloads the page */
  retry?: () => void;
};

/**
 * One full-page error screen for every case (#30): 404, 401, 403, 429, 500, 503, 504 and offline
 * (ERROR_SCREENS). Says what happened and what to do next; the raw error never reaches the screen.
 * Used by app/not-found.tsx, app/error.tsx and app/global-error.tsx, inside the page frame.
 */
export function ErrorScreen({ kind, error, retry }: Props) {
  const t = useTranslations('common');
  useReportError(error);
  const online = useOnline();
  const shown = kind ?? errorScreenKind(error, online);
  const spec = ERROR_SCREENS[shown];
  const tryAgain = useCallback(() => (retry ? retry() : window.location.reload()), [retry]);

  // Offline: try again by itself once the connection is back
  const wasOffline = useRef(!online);
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
    } else if (wasOffline.current) {
      wasOffline.current = false;
      tryAgain();
    }
  }, [online, tryAgain]);

  const button = (action: ErrorScreenAction, primary: boolean) => {
    const variant = primary ? 'default' : 'outline';
    if (action === 'retry') {
      return (
        <Button key={action} variant={variant} onClick={tryAgain}>
          {t('errorPageRetry')}
        </Button>
      );
    }
    const href = action === 'login' ? LOGIN_HREF : ROUTES.HOME;
    if (!href) {
      return null;
    }
    return (
      <Button key={action} variant={variant} asChild>
        <Link href={href}>{t(action === 'login' ? 'errScreenLogIn' : 'goHome')}</Link>
      </Button>
    );
  };
  // The main button is the first one shown (Log in drops out until accounts exist)
  const actions = spec.actions.filter((a) => a !== 'login' || LOGIN_HREF);

  return (
    <PageShell className="flex-1 justify-center">
      <ErrorState
        tone={spec.tone}
        icon={spec.icon}
        code={spec.status ? `${spec.status} · ${t(spec.codeKey)}` : t(spec.codeKey)}
        title={t(spec.titleKey)}
        body={t(spec.bodyKey)}
        // Server errors reach the browser without details; the digest matches the server log
        detail={shown === 'server' && error?.digest ? t('errorPageId', { id: error.digest }) : undefined}
        actions={actions.map((a, i) => button(a, i === 0))}
      />
    </PageShell>
  );
}
