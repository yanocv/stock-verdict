'use client';

import { Button } from '@/components/ui/button';
import { useLangStore } from '@/state/langStore';

const LANGUAGES = ['en', 'ja', 'pt'] as const;

/** EN / JA / PT buttons; the choice is saved in the browser (langStore) */
export function LanguageSwitcher() {
  const { locale, setLocale } = useLangStore();
  return (
    <div className="flex gap-2">
      {LANGUAGES.map((lang) => (
        <Button key={lang} variant={locale === lang ? 'default' : 'outline'} size="sm" onClick={() => setLocale(lang)}>
          {lang.toUpperCase()}
        </Button>
      ))}
    </div>
  );
}
