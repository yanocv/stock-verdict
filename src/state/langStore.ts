import { create } from 'zustand';

export const LOCALES = ['en', 'ja', 'pt'] as const;
export type Locale = (typeof LOCALES)[number];

/** Only a language the app has: a value saved by an older version or edited by hand is ignored */
export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v);

interface LangState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  hydrated: boolean;
}

export const useLangStore = create<LangState>((set) => ({
  locale: 'en',
  hydrated: false,
  setLocale: (locale) => {
    set({ locale });
    try {
      localStorage.setItem('preferred-locale', locale);
    } catch {}
  },
}));

// Hydration helper (call once in a client component)
export function hydrateLocalePreference() {
  try {
    const saved = localStorage.getItem('preferred-locale');
    if (isLocale(saved)) {
      useLangStore.setState({ locale: saved });
    }
  } catch {}
  useLangStore.setState({ hydrated: true });
}
