'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { THEME_STORAGE_KEY, type Theme } from '@/constants/theme';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed the theme
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      applyTheme(e.newValue === 'dark' ? 'dark' : 'light', false);
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The .dark class on <html> is the source of truth; THEME_SCRIPT sets it before the first paint */
const getSnapshot = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');
// The server can't know the saved choice; React re-renders with the real one right after hydration, without a warning
const getServerSnapshot = (): Theme => 'light';

export function applyTheme(theme: Theme, save = true) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  if (save) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }
  listeners.forEach((l) => l());
}

/** Re-applies the saved choice, for a screen that replaces <html> (global-error) */
export function applySavedTheme() {
  try {
    applyTheme(localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light', false);
  } catch {}
}

/** The current theme and a toggle; the choice is saved in this browser */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const toggle = useCallback(() => applyTheme(theme === 'dark' ? 'light' : 'dark'), [theme]);
  return { theme, toggle };
}
