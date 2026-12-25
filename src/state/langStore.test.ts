import { describe, it, expect, beforeEach } from 'vitest';
import { hydrateLocalePreference, isLocale, useLangStore } from './langStore';

describe('saved language', () => {
  beforeEach(() => {
    localStorage.clear();
    useLangStore.setState({ locale: 'en', hydrated: false });
  });

  it('only a language the app has is used', () => {
    expect(['en', 'ja', 'pt'].every(isLocale)).toBe(true);
    for (const bad of ['de', 'EN', '', null, 1, '__proto__']) {
      expect(isLocale(bad)).toBe(false);
    }
  });

  it('a saved language is restored; anything else keeps English', () => {
    localStorage.setItem('preferred-locale', 'ja');
    hydrateLocalePreference();
    expect(useLangStore.getState()).toMatchObject({ locale: 'ja', hydrated: true });
    useLangStore.setState({ locale: 'en' });
    localStorage.setItem('preferred-locale', 'xx-<b>');
    hydrateLocalePreference();
    expect(useLangStore.getState().locale).toBe('en');
  });
});
