import type { LucideIcon } from 'lucide-react';
import { Activity, DollarSign, Gauge, Globe, Landmark, Newspaper, Ruler, Search, ShieldCheck, TrendingUp } from 'lucide-react';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import type { InvestorLens, LynchCategory, StockVerdictResponse, VerdictCap, VerdictScore } from '@/types';
import type { WatchlistTag } from './hooks/useWatchlist';
import type { CheckedRatio } from '@/lib/formulas/ownRatios';
import type { NoValueReason } from '@/lib/formulas/fairValue';
import type { ChartLine, Range } from './chart';
import type { ValueMeasures } from '@/lib/formulas/valueMeasures';

export type ScoreDimension = {
  key: Exclude<keyof VerdictScore, 'overall'>;
  /** Weight in the overall score, from the engine params so labels can't drift from the maths */
  weight: number;
  labelKey: string;
  /** What it measures (CALCULATIONS §6.2) */
  descKey: string;
  icon: LucideIcon;
  barClass: string;
};

const w = DEFAULT_ENGINE_PARAMS.weights;

/** The six parts of the overall score, in screen order */
export const SCORE_DIMENSIONS: ScoreDimension[] = [
  { key: 'valuation', weight: w.valuation, labelKey: 'dimValuation', descKey: 'dimValuationDesc', icon: Gauge, barClass: 'bg-chart-1' },
  { key: 'financials', weight: w.financials, labelKey: 'dimFinancials', descKey: 'dimFinancialsDesc', icon: DollarSign, barClass: 'bg-chart-2' },
  { key: 'health', weight: w.health, labelKey: 'dimHealth', descKey: 'dimHealthDesc', icon: ShieldCheck, barClass: 'bg-chart-3' },
  { key: 'technical', weight: w.technical, labelKey: 'dimTechnical', descKey: 'dimTechnicalDesc', icon: Activity, barClass: 'bg-chart-4' },
  { key: 'macro', weight: w.macro, labelKey: 'dimMacro', descKey: 'dimMacroDesc', icon: Globe, barClass: 'bg-chart-5' },
  { key: 'news', weight: w.news, labelKey: 'dimNews', descKey: 'dimNewsDesc', icon: Newspaper, barClass: 'bg-chart-6' },
];

/** The investor lenses: names are the same in every language */
const LENSES: Partial<Record<InvestorLens, { short: string; full: string; icon: LucideIcon }>> = {
  buffett: { short: 'Buffett', full: 'Warren Buffett', icon: Landmark },
  graham: { short: 'Graham', full: 'Benjamin Graham', icon: Ruler },
  lynch: { short: 'Lynch', full: 'Peter Lynch', icon: TrendingUp },
};

/** What each lens checks, under its name on the lens card */
export const LENS_FOCUS_KEY: Partial<Record<InvestorLens, string>> = {
  buffett: 'lensFocusQuality',
  graham: 'lensFocusSafety',
  lynch: 'lensFocusGrowth',
};

export function lensInfo(lens: InvestorLens): { short: string; full: string; icon: LucideIcon } {
  return LENSES[lens] ?? { short: lens, full: lens, icon: Search };
}

export const LYNCH_CATEGORY_KEY: Record<LynchCategory, string> = {
  'slow-grower': 'lynchCatSlowGrower',
  stalwart: 'lynchCatStalwart',
  'fast-grower': 'lynchCatFastGrower',
  cyclical: 'lynchCatCyclical',
  turnaround: 'lynchCatTurnaround',
  'asset-play': 'lynchCatAssetPlay',
};

/** Watchlist tags, in the order shown, with their message keys */
export const WATCHLIST_TAGS: { tag: WatchlistTag; labelKey: string }[] = [
  { tag: 'long-term', labelKey: 'wlTagLongTerm' },
  { tag: 'swing', labelKey: 'wlTagSwing' },
  { tag: 'dividend', labelKey: 'wlTagDividend' },
  { tag: 'JP', labelKey: 'wlTagJp' },
  { tag: 'US', labelKey: 'wlTagUs' },
  { tag: 'growth', labelKey: 'wlTagGrowth' },
  { tag: 'value', labelKey: 'wlTagValue' },
];

/** Card text for each reason there is no fair value (CALCULATIONS §5.9) */
export const NO_VALUE_TEXT: Record<NoValueReason, string> = {
  'currency-mismatch': 'noValueCurrency',
  'non-operating-earnings': 'noValueNonOperating',
  'no-profit-or-cash': 'noValueNoProfit',
  'debt-exceeds-value': 'noValueDebt',
  'roe-too-low': 'noValueRoe',
  'missing-data': 'noValueMissing',
};

type Financials = StockVerdictResponse['financials'];

/**
 * Key metrics, in the order shown. `check` names our own ratio that is compared
 * with Yahoo's (DATA_PLAN.md §3); Yahoo's figure shows only when they disagree.
 */
export const KEY_METRICS: { labelKey: string; value: (f: Financials) => number | null; kind: 'number' | 'percent'; digits: number; check?: CheckedRatio }[] = [
  { labelKey: 'metricPe', value: (f) => f.peRatio, kind: 'number', digits: 1, check: 'peRatio' },
  { labelKey: 'metricPs', value: (f) => f.psRatio, kind: 'number', digits: 1, check: 'psRatio' },
  { labelKey: 'metricPb', value: (f) => f.pbRatio, kind: 'number', digits: 2, check: 'pbRatio' },
  { labelKey: 'metricPeg', value: (f) => f.pegRatio, kind: 'number', digits: 2 },
  { labelKey: 'metricEps', value: (f) => f.eps, kind: 'number', digits: 2, check: 'eps' },
  { labelKey: 'metricRoe', value: (f) => f.roe, kind: 'percent', digits: 1, check: 'roe' },
  { labelKey: 'metricOpMargin', value: (f) => f.operatingMargin, kind: 'percent', digits: 1, check: 'operatingMargin' },
  { labelKey: 'metricNetMargin', value: (f) => f.netProfitMargin, kind: 'percent', digits: 1, check: 'netProfitMargin' },
  { labelKey: 'metricDe', value: (f) => f.debtToEquity, kind: 'number', digits: 2, check: 'debtToEquity' },
  { labelKey: 'metricCurrentRatio', value: (f) => f.currentRatio, kind: 'number', digits: 2, check: 'currentRatio' },
  { labelKey: 'metricDivYield', value: (f) => f.dividendYield, kind: 'percent', digits: 1, check: 'dividendYield' },
  { labelKey: 'metricBeta', value: (f) => f.beta, kind: 'number', digits: 2, check: 'beta' },
];

/** Wider value measures card (CALCULATIONS §7.4): label, value and how it is shown */
export const VALUE_MEASURES: { labelKey: string; value: (v: ValueMeasures) => number | null; kind: 'ratio' | 'signed' | 'times' }[] = [
  { labelKey: 'vmFcfYield', value: (v) => v.fcfYield, kind: 'ratio' },
  { labelKey: 'vmEvEbit', value: (v) => v.evToEbit, kind: 'times' },
  { labelKey: 'vmPeMedian', value: (v) => v.peHistory?.median ?? null, kind: 'times' },
  { labelKey: 'vmPeVsHistory', value: (v) => v.peVsHistory, kind: 'signed' },
];

/** Split model (CALCULATIONS §6.8): the gate behind each cap, as a short name */
export const CAP_GATE_KEY: Record<VerdictCap['gate'], string> = {
  '0': 'capGate0',
  '1': 'capGate1',
  '1b': 'capGate1b',
  '2': 'capGate2',
  '3': 'capGate3',
  '4': 'capGate4',
  '5': 'capGate5',
  '6': 'capGate6',
  durability: 'capGateDurability',
  data: 'capGateData',
};

/** Split model scores in the order shown; Expectations runs the other way (high = the price assumes good news) */
export const SPLIT_SCORES = [
  { key: 'quality', labelKey: 'splitQuality', descKey: 'splitQualityDesc', weight: DEFAULT_ENGINE_PARAMS.split.weights.quality, inverted: false },
  { key: 'value', labelKey: 'splitValue', descKey: 'splitValueDesc', weight: DEFAULT_ENGINE_PARAMS.split.weights.value, inverted: false },
  { key: 'expectations', labelKey: 'splitExpectations', descKey: 'splitExpectationsDesc', weight: DEFAULT_ENGINE_PARAMS.split.weights.expectations, inverted: true },
] as const;

/** Tabs of the stock page, in order */
export const RESULT_TABS = [
  { value: 'overview', labelKey: 'tabOverview' },
  { value: 'why', labelKey: 'tabWhyVerdict' },
  { value: 'financials', labelKey: 'tabFinancials' },
  { value: 'macro', labelKey: 'tabMarketNews' },
  { value: 'how', labelKey: 'tabHowItWorks' },
] as const;

/** Price chart legend, in screen order: the line, its message key and its swatch (#37: each is a show / hide button) */
export const CHART_LEGEND: readonly { line: ChartLine; key: string; swatch: string }[] = [
  { line: 'close', key: 'chartPrice', swatch: 'h-0.5 bg-chart-price' },
  { line: 'sma50', key: 'chartSma50', swatch: 'h-0.5 bg-chart-sma50' },
  { line: 'sma200', key: 'chartSma200', swatch: 'h-0.5 bg-chart-sma200' },
  { line: 'fair', key: 'fairValue', swatch: 'h-0 border-t-2 border-dashed border-chart-fair' },
];

/** What the change above the chart covers, per period */
export const CHART_PERIOD_KEY: Record<Range, string> = {
  '1M': 'chartPeriod1M',
  '6M': 'chartPeriod6M',
  YTD: 'chartPeriodYTD',
  '1Y': 'chartPeriod1Y',
  '5Y': 'chartPeriod5Y',
  MAX: 'chartPeriodMAX',
};
