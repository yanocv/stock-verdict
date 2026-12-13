'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode} from 'react';
import { useEffect, useState } from 'react';
import { NextIntlClientProvider } from "next-intl";
import { useLangStore, hydrateLocalePreference } from '../state/langStore';
import { getMessages } from '../i18n/messages';

/**
 * next-intl's time zone, fixed so the server and the browser format the same
 * (no ENVIRONMENT_FALLBACK warning, no hydration mismatch). The app's own dates
 * go through utils/format.ts with an explicit JST or ET; this is the default
 * for anything formatted through next-intl.
 */
const TIME_ZONE = 'Asia/Tokyo';

type Props = {
  children: ReactNode;
};

export default function Providers({ children }: Props) {
  const [queryClient] = useState(() => new QueryClient());
  const locale = useLangStore((s) => s.locale);
  const hydrated = useLangStore((s) => s.hydrated);

  // Hydrate locale preference once
  useEffect(() => {
    if (!hydrated) {
      hydrateLocalePreference();
    }
  }, [hydrated]);

  const messages = getMessages(locale);

  return (
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale={locale} messages={messages} timeZone={TIME_ZONE}>
        {children}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}
