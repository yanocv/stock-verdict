import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_SCRIPT, THEME_STORAGE_KEY } from '@/constants/theme';
import { applySavedTheme, applyTheme } from './useTheme';

// Node's own localStorage hides jsdom's in this setup; a small in-memory one instead (as in useWatchlist.test.ts)
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  clear: () => store.clear(),
});

const root = () => document.documentElement;

afterEach(() => {
  root().classList.remove('dark');
  localStorage.clear();
});

describe('theme', () => {
  it('is light by default, with nothing saved', () => {
    new Function(THEME_SCRIPT)();
    expect(root().classList.contains('dark')).toBe(false);
  });

  it('the head script applies a saved dark choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    new Function(THEME_SCRIPT)();
    expect(root().classList.contains('dark')).toBe(true);
  });

  it('applyTheme switches the class and saves the choice', () => {
    applyTheme('dark');
    expect(root().classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    applyTheme('light');
    expect(root().classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('applySavedTheme restores the saved choice without writing', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    applySavedTheme();
    expect(root().classList.contains('dark')).toBe(true);
  });
});
