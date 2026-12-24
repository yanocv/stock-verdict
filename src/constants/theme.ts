import type { LucideIcon } from 'lucide-react';
import { Monitor, Moon, Sun } from 'lucide-react';

/** The theme on screen */
export type Theme = 'light' | 'dark';
/** What the user chose; System follows the device (prefers-color-scheme) */
export type ThemeChoice = Theme | 'system';

/** Where a Light or Dark choice is saved in the browser (localStorage); nothing saved = System */
export const THEME_STORAGE_KEY = 'preferred-theme';
/** Attribute on <html> with the choice, so the theme button shows the right icon before React runs */
export const THEME_CHOICE_ATTR = 'data-theme-choice';
export const DEFAULT_THEME_CHOICE: ThemeChoice = 'system';

/** The menu's choices, in order (#45): icon and message keys */
export const THEME_CHOICES: readonly { value: ThemeChoice; icon: LucideIcon; labelKey: string; noteKey?: string }[] = [
  { value: 'light', icon: Sun, labelKey: 'themeLight' },
  { value: 'dark', icon: Moon, labelKey: 'themeDark' },
  { value: 'system', icon: Monitor, labelKey: 'themeSystem', noteKey: 'themeSystemNote' },
];

/** The saved choice, if it is one we know; anything else (or nothing) means System */
export function parseThemeChoice(saved: string | null): ThemeChoice {
  return saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME_CHOICE;
}

/** The theme a choice gives, on a device that prefers dark or not */
export function resolveTheme(choice: ThemeChoice, deviceDark: boolean): Theme {
  return choice === 'system' ? (deviceDark ? 'dark' : 'light') : choice;
}

/**
 * Runs in <head> before the page is painted, so the page never flashes the wrong theme:
 * a saved Light or Dark wins, otherwise the device setting decides (System, the default
 * since #45; owner, 2026-12-14). Keep it in step with parseThemeChoice / resolveTheme.
 */
export const THEME_SCRIPT = `try{var c=localStorage.getItem('${THEME_STORAGE_KEY}');if(c!=='light'&&c!=='dark'){c='system'}var d=c==='dark'||(c==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.toggle('dark',d);r.setAttribute('${THEME_CHOICE_ATTR}',c)}catch(e){}`;
