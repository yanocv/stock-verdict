import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseThemeChoice, resolveTheme, THEME_CHOICE_ATTR, THEME_SCRIPT, THEME_STORAGE_KEY } from '@/constants/theme';
import { applySavedTheme, applyThemeChoice } from './useTheme';

// Node's own localStorage hides jsdom's in this setup; a small in-memory one instead (as in useWatchlist.test.ts)
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
});

// jsdom has no matchMedia: a device that prefers dark or not
let deviceDark = false;
beforeEach(() => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('dark') && deviceDark, addEventListener: () => {}, removeEventListener: () => {} }));
});

const root = () => document.documentElement;
const isDark = () => root().classList.contains('dark');
const runHeadScript = () => new Function(THEME_SCRIPT)();

afterEach(() => {
  root().classList.remove('dark');
  root().removeAttribute(THEME_CHOICE_ATTR);
  localStorage.clear();
  deviceDark = false;
});

describe('theme choice', () => {
  it('is System when nothing (or something unknown) is saved', () => {
    expect(parseThemeChoice(null)).toBe('system');
    expect(parseThemeChoice('blue')).toBe('system');
    expect(parseThemeChoice('dark')).toBe('dark');
  });

  it('System follows the device; Light and Dark override it', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('head script', () => {
  it('follows the device when nothing is saved (System by default)', () => {
    deviceDark = true;
    runHeadScript();
    expect(isDark()).toBe(true);
    expect(root().getAttribute(THEME_CHOICE_ATTR)).toBe('system');
  });

  it('stays light on a light device with nothing saved', () => {
    runHeadScript();
    expect(isDark()).toBe(false);
  });

  it('a saved choice wins over the device', () => {
    deviceDark = true;
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    runHeadScript();
    expect(isDark()).toBe(false);
    expect(root().getAttribute(THEME_CHOICE_ATTR)).toBe('light');

    deviceDark = false;
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    runHeadScript();
    expect(isDark()).toBe(true);
  });
});

describe('applyThemeChoice', () => {
  it('saves Light or Dark and shows it', () => {
    applyThemeChoice('dark');
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    applyThemeChoice('light');
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('System clears the saved choice and follows the device', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    deviceDark = true;
    applyThemeChoice('system');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    expect(isDark()).toBe(true);
    expect(root().getAttribute(THEME_CHOICE_ATTR)).toBe('system');
  });

  it('applySavedTheme restores the saved choice without writing', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    applySavedTheme();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
