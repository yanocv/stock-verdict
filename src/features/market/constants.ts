import type { LucideIcon } from 'lucide-react';
import { ArrowLeftRight, Globe, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { MarketIndex } from '@/app/api/market/route';
import type { Direction } from './utils';

/** The market overview's sections, in screen order */
export const REGIONS: { region: MarketIndex['region']; labelKey: string; icon: LucideIcon }[] = [
  { region: 'US', labelKey: 'mktUs', icon: Globe },
  { region: 'JP', labelKey: 'mktJp', icon: Globe },
  { region: 'FX', labelKey: 'mktFx', icon: ArrowLeftRight },
];

export const DIRECTION_ICON: Record<Direction, LucideIcon> = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
};

export const DIRECTION_CLASS: Record<Direction, string> = {
  up: 'text-green-600',
  down: 'text-red-500',
  flat: 'text-muted-foreground',
};
