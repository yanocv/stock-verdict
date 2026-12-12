'use client';

import { useTranslations } from 'next-intl';
import { ChoiceGroup } from '@/components/common/ChoiceGroup';
import { useLangStore, type Locale } from '@/state/langStore';

const LANGUAGES: { value: Locale; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'ja', label: 'JA' },
  { value: 'pt', label: 'PT' },
];

/** EN / JA / PT buttons; the choice is saved in the browser (langStore) */
export function LanguageSwitcher() {
  const t = useTranslations('common');
  const { locale, setLocale } = useLangStore();
  return <ChoiceGroup label={t('switchLanguage')} options={LANGUAGES} value={locale} onChange={setLocale} />;
}
