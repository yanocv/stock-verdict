'use client';

import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';
import { HeaderSearch } from '@/components/common/HeaderSearch';
import { cn } from '@/lib/utils';
import { STEPS, TRY_PLACEHOLDER } from '../constants';
import { useActiveStep } from '../hooks/useActiveStep';

const IDS = STEPS.map((s) => s.id);

/** "On this page": the eight steps (the one in view highlighted) and a search for another stock; stays in view from 1,024 px */
export function StepsMenu() {
  const t = useTranslations('common');
  const active = useActiveStep(IDS);
  return (
    <Card className="flex flex-col gap-3 p-3">
      <nav aria-labelledby="hiw-menu-title" className="flex flex-col gap-1">
        <p id="hiw-menu-title" className="px-3 pt-2 pb-1 text-label uppercase text-subtle-foreground">{t('hiwOnThisPage')}</p>
        <ol className="flex flex-col gap-0.5">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={active === s.id ? 'location' : undefined}
                className={cn(
                  'block rounded-md px-3 py-1.5 text-note transition-colors hover:bg-hover',
                  active === s.id ? 'bg-info font-semibold text-info-foreground' : 'text-muted-foreground'
                )}
              >
                {i + 1}. {t(s.titleKey)}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex flex-col gap-2 border-t px-3 pt-3 pb-2">
        <p className="text-note text-muted-foreground">{t('hiwTryAnother')}</p>
        <HeaderSearch placeholder={TRY_PLACEHOLDER} />
      </div>
    </Card>
  );
}
