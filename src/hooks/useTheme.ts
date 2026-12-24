'use client';

import { useSyncExternalStore } from 'react';
import { parseThemeChoice, resolveTheme, THEME_CHOICE_ATTR, THEME_STORAGE_KEY, type Theme, type ThemeChoice } from '@/constants/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

const deviceDark = () => typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
const root = () => document.documentElement;

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the choice
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyThemeChoice(parseThemeChoice(e.newValue), false);
    }
  };
  // The device switched between light and dark: System follows it while the page is open
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
  const onDevice = () => {
    if (getChoice() === 'system') {
      applyThemeChoice('system', false);
    }
  };
  window.addEventListener('storage', onStorage);
  media?.addEventListener('change', onDevice);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
    media?.removeEventListener('change', onDevice);
  };
}

/** The choice and the .dark class on <html> are the source of truth; THEME_SCRIPT sets both before the first paint */
const getChoice = (): ThemeChoice => parseThemeChoice(root().getAttribute(THEME_CHOICE_ATTR));
const getTheme = (): Theme => (root().classList.contains('dark') ? 'dark' : 'light');
// The server can't know the choice; React re-renders with the real one right after hydration, without a warning
const serverChoice = (): ThemeChoice => 'system';
const serverTheme = (): Theme => 'light';

/** Show a choice; Light or Dark is saved in this browser, System clears the saved choice */
export function applyThemeChoice(choice: ThemeChoice, save = true) {
  root().classList.toggle('dark', resolveTheme(choice, deviceDark()) === 'dark');
  root().setAttribute(THEME_CHOICE_ATTR, choice);
  if (save) {
    try {
      if (choice === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, choice);
      }
    } catch {}
  }
  listeners.forEach((l) => l());
}

/** Re-applies the saved choice, for a screen that replaces <html> (global-error) */
export function applySavedTheme() {
  try {
    applyThemeChoice(parseThemeChoice(localStorage.getItem(THEME_STORAGE_KEY)), false);
  } catch {}
}

/** The chosen theme (Light / Dark / System), the theme on screen, and a setter; the choice is saved in this browser */
export function useTheme() {
  const choice = useSyncExternalStore(subscribe, getChoice, serverChoice);
  const theme = useSyncExternalStore(subscribe, getTheme, serverTheme);
  return { choice, theme, setChoice: applyThemeChoice };
}
