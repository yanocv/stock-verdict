'use client';

import { useState, type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Menu, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { NAV_ITEMS, type NavItem } from '@/constants/navigation';
import { ROUTES } from '@/constants/routes';
import { LOCAL_FEATURES } from '@/lib/localFeatures';
import { cn } from '@/lib/utils';
import { useHeaderStore } from '@/state/headerStore';
import { HeaderSearch } from './HeaderSearch';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Logo } from './Logo';
import { LinkPendingBar } from './ProgressBar';
import { ThemeMenu, ThemeSwitch } from './ThemeMenu';

const items = NAV_ITEMS.filter((i) => LOCAL_FEATURES || !i.localOnly);

/** Figma part "Nav link": muted, darker on hover, blue and bold on the current page */
function NavLink({ item, className, ...rest }: { item: NavItem } & Omit<ComponentProps<'a'>, 'href'>) {
  const t = useTranslations('common');
  const pathname = usePathname();
  const active = !item.external && pathname === item.href;
  const classes = cn(
    'whitespace-nowrap rounded-sm py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground',
    active && 'font-semibold text-link hover:text-link',
    className,
  );
  if (item.external) {
    return (
      <a {...rest} href={item.href} target="_blank" rel="noopener noreferrer" className={classes}>
        {t(item.labelKey)}
      </a>
    );
  }
  return (
    <Link {...rest} href={item.href} aria-current={active ? 'page' : undefined} className={classes}>
      {t(item.labelKey)}
      <LinkPendingBar />
    </Link>
  );
}

/**
 * Figma parts "Header" (desktop, 64 high) and "Mobile header" (56 high, under
 * 768 px): logo, search, links, language. The same on every page; it never
 * reloads. Log in / Sign up and the member version come with accounts.
 */
export function SiteHeader() {
  const t = useTranslations('common');
  const [searchOpen, setSearchOpen] = useState(false);
  // Home has its own large search in the hero, so the header drops its box there and centres the nav;
  // the stock check (/?ticker=) has no hero, so it keeps the box
  const stockCheck = useHeaderStore((s) => s.stockCheck);
  const showSearch = usePathname() !== ROUTES.HOME || stockCheck;

  return (
    <header className="sticky top-0 z-40 border-b bg-card">
      {/* Desktop */}
      <div className="mx-auto hidden h-header max-w-content items-center gap-6 px-page md:flex">
        <Logo label={t('logoHome')} />
        {showSearch && <HeaderSearch className="w-full max-w-[400px]" />}
        <nav aria-label={t('navMain')} className={cn('flex items-center gap-5', !showSearch && 'flex-1 justify-center')}>
          {items.map((item) => <NavLink key={item.href} item={item} />)}
        </nav>
        {showSearch && <div className="flex-1" />}
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <ThemeMenu />
        </div>
      </div>

      {/* Mobile */}
      <div className="flex h-header-mobile items-center gap-2 px-page-mobile md:hidden">
        <Logo label={t('logoHome')} />
        <div className="flex-1" />
        {showSearch && (
          <Button variant="ghost" size="icon" aria-label={t('navSearch')} aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
            <Search />
          </Button>
        )}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('navMenu')}>
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent closeLabel={t('close')} aria-describedby={undefined}>
            <SheetTitle className="text-subheading">{t('navMenu')}</SheetTitle>
            <nav aria-label={t('navMain')} className="flex flex-col">
              {items.map((item) => (
                <SheetClose asChild key={item.href}>
                  <NavLink item={item} className="py-2.5" />
                </SheetClose>
              ))}
            </nav>
            {/* Labelled switches, not the desktop menu (no menu inside a menu, #45) */}
            <div className="flex flex-col gap-2">
              <span className="text-caption font-semibold text-subtle-foreground" aria-hidden>{t('navLanguage')}</span>
              <LanguageSwitcher />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-caption font-semibold text-subtle-foreground" aria-hidden>{t('themeTitle')}</span>
              <ThemeSwitch />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      {showSearch && searchOpen && (
        <div className="border-t px-page-mobile py-2 md:hidden">
          <HeaderSearch autoFocus onDone={() => setSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}

