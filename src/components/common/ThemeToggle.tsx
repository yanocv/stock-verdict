'use client';

import { useTranslations } from 'next-intl';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/useTheme';

/**
 * Figma part "Theme button": a moon in light, a sun in dark. Both icons are rendered and CSS
 * shows the right one (globals.css, .theme-icon-*), so a saved dark choice shows the sun from the
 * first paint, before React knows the theme.
 */
export function ThemeToggle() {
  const t = useTranslations('common');
  const { theme, toggle } = useTheme();
  return (
    <Button variant="outline" size="icon" aria-label={t('themeDark')} title={t('themeDark')} aria-pressed={theme === 'dark'} onClick={toggle}>
      <Moon className="theme-icon-light" aria-hidden />
      <Sun className="theme-icon-dark" aria-hidden />
    </Button>
  );
}
