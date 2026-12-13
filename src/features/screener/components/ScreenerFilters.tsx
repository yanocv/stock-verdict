'use client';

import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { ChoiceGroup } from '@/components/common/ChoiceGroup';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { VerdictRecommendation } from '@/types';
import { useVerdictWord } from '@/features/verdict/components/VerdictBadge';
import { ALL_SECTORS, VERDICTS } from '../constants';
import { useIndustryLabel } from '../hooks/useIndustryLabel';
import type { IndustryGroup, ScreenerFilter, VerdictFilter } from '../utils';

interface Props {
  filter: ScreenerFilter;
  onChange: (filter: ScreenerFilter) => void;
  counts: Record<VerdictRecommendation, number>;
  /** Rows with a verdict (failed rows have none) */
  checked: number;
  /** Industry groups in the scan (industryGroupsOf) */
  industries: IndustryGroup[];
}

/** Verdict segments with counts, name or ticker search, industry menu (Figma 01, Screener · wide) */
export function ScreenerFilters({ filter, onChange, counts, checked, industries }: Props) {
  const t = useTranslations('common');
  const locale = useLocale();
  const label = useIndustryLabel();
  // A–Z (あ–ん in Japanese) by the name on screen
  const menu = industries.map((g) => ({ key: g.key, label: label(g) })).sort((a, b) => a.label.localeCompare(b.label, locale));
  const word = useVerdictWord();
  const options: { value: VerdictFilter; label: string }[] = [
    { value: 'ALL', label: t('scrFilterAll', { n: checked }) },
    ...VERDICTS.map((v) => ({ value: v, label: `${word(v)} ${counts[v]}` })),
  ];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <ChoiceGroup options={options} value={filter.verdict} onChange={(verdict) => onChange({ ...filter, verdict })} label={t('scrFilterVerdict')} />
      <div className="relative w-full sm:w-[240px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle-foreground" aria-hidden />
        <Input
          type="search"
          value={filter.query}
          onChange={(e) => onChange({ ...filter, query: e.target.value })}
          placeholder={t('scrFilterQuery')}
          aria-label={t('scrFilterQuery')}
          className="pl-9"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
      <Select value={filter.industry ?? ALL_SECTORS} onValueChange={(v) => onChange({ ...filter, industry: v === ALL_SECTORS ? null : v })}>
        <SelectTrigger className="w-full sm:w-auto sm:min-w-[150px]" aria-label={t('scrFilterSector')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_SECTORS}>{t('scrSectorAll')}</SelectItem>
          {menu.map((m) => (
            <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-caption text-subtle-foreground lg:ml-auto">{t('scrSorted')}</span>
    </div>
  );
}
