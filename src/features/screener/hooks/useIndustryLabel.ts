'use client';

import { useTranslations } from 'next-intl';
import { INDUSTRY_LABEL_KEYS } from '../constants';
import type { IndustryGroup } from '../utils';

/** The short industry name in the chosen language, or Yahoo's sector when the industry has none (#39) */
export function useIndustryLabel() {
  const t = useTranslations('common');
  return (group: IndustryGroup) => (group.id ? t(INDUSTRY_LABEL_KEYS[group.id]) : group.sector);
}
