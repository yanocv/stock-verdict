'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { HOME_SHORTCUTS } from '../constants';

type ShortcutLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; external?: boolean };

/** A shortcut's link; How it works opens the docs site in a new tab. Passes the Button's classes through (asChild) */
function ShortcutLink({ href, external, ...props }: ShortcutLinkProps) {
  return external
    ? <a href={href} target="_blank" rel="noopener noreferrer" {...props} />
    : <Link href={href} {...props} />;
}

/**
 * Under the markets (Figma 01 Home): Screener, How it works and Simulator cards
 * on desktop; on phones only "Open screener", full width.
 */
export function HomeShortcuts() {
  const t = useTranslations('common');
  const [first] = HOME_SHORTCUTS;

  return (
    <>
      <div className="hidden w-full gap-4 pt-3 md:grid md:grid-cols-3">
        {HOME_SHORTCUTS.map((s) => (
          <Card key={s.href} className="flex flex-col gap-3 p-5 shadow-none">
            <CardHeader className="p-0">
              <CardTitle>{t(s.titleKey)}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col items-start gap-3 p-0">
              <CardDescription className="flex-1 text-muted-foreground">{t(s.bodyKey)}</CardDescription>
              <Button asChild variant="outline" size="sm">
                <ShortcutLink href={s.href} external={'external' in s && s.external}>
                  <ArrowRight aria-hidden />
                  {t(s.actionKey)}
                </ShortcutLink>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <Button asChild variant="outline" className="w-full md:hidden">
        <Link href={first.href}>
          <ArrowRight aria-hidden />
          {t(first.actionKey)}
        </Link>
      </Button>
    </>
  );
}
