'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { THEME_CHOICES } from '@/constants/theme';
import { useTheme } from '@/hooks/useTheme';
import { ChoiceGroup } from './ChoiceGroup';

/**
 * Figma part "Theme button" (#45): shows the icon of the choice (sun, moon, screen) and opens
 * a menu of Light / Dark / System. All three icons are rendered and CSS shows the chosen one
 * (globals.css, .theme-icon-*, by the data-theme-choice attribute THEME_SCRIPT sets), so the
 * right icon shows from the first paint, before React knows the choice.
 */
export function ThemeMenu() {
  const t = useTranslations('common');
  const { choice, setChoice } = useTheme();
  const current = THEME_CHOICES.find((c) => c.value === choice)!;
  const label = t('themeButton', { choice: t(current.labelKey) });

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label={label} title={label}>
          {THEME_CHOICES.map(({ value, icon: Icon }) => (
            <Icon key={value} className={`theme-icon-${value}`} aria-hidden />
          ))}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t('themeTitle')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={choice} onValueChange={(v) => {
            const picked = THEME_CHOICES.find((c) => c.value === v);
            if (picked) {
              setChoice(picked.value);
            }
          }}>
          {THEME_CHOICES.map(({ value, icon: Icon, labelKey, noteKey }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden />
              <span className="flex flex-col">
                {t(labelKey)}
                {noteKey && <span className="text-caption font-normal text-subtle-foreground">{t(noteKey)}</span>}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The mobile menu's Light / Dark / System switch (no menu inside a menu) */
export function ThemeSwitch() {
  const t = useTranslations('common');
  const { choice, setChoice } = useTheme();
  const options = THEME_CHOICES.map(({ value, icon, labelKey }) => ({ value, icon, label: t(labelKey) }));
  // Three equal columns across the menu, so the three choices stay on one line on a phone
  return <ChoiceGroup label={t('themeTitle')} options={options} value={choice} onChange={setChoice} className="grid w-full grid-cols-3" />;
}
