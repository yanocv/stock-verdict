'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

/**
 * Figma 02 Stock check · Watchlist while logged out: a member action (watchlist,
 * holdings, alerts) asks the visitor to log in. Accounts come with #32; until
 * then "Log in" is shown but can't be used yet, and nothing is saved.
 */
export function LoginPrompt({ trigger }: { trigger: ReactNode }) {
  const t = useTranslations('common');
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogTitle>{t('loginPromptTitle')}</DialogTitle>
        <DialogDescription>{t('loginPromptBody')}</DialogDescription>
        <p className="text-caption text-subtle-foreground">{t('loginPromptSoon')}</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{t('loginPromptNotNow')}</Button>
          </DialogClose>
          <Button disabled>{t('loginPromptLogIn')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
