/**
 * Industry benchmark data for ratio evaluation.
 * All thresholds are approximate; real-world analysis should use live data.
 */

export interface IndustryBenchmarks {
  pe: { cheap: number; fair: number; expensive: number };
  ps: { cheap: number; fair: number; expensive: number };
  operatingMargin: { poor: number; average: number; good: number };
  roe: { poor: number; average: number; good: number };
  debtToEquity: { low: number; moderate: number; high: number };
}

const INDUSTRY_BENCHMARKS: Record<string, IndustryBenchmarks> = {
  'Auto Manufacturing': {
    pe: { cheap: 8, fair: 12, expensive: 20 },
    ps: { cheap: 0.3, fair: 0.6, expensive: 1.5 },
    operatingMargin: { poor: 3, average: 6, good: 10 },
    roe: { poor: 5, average: 10, good: 18 },
    debtToEquity: { low: 0.5, moderate: 1.5, high: 2.5 },
  },
  // Electronic components, hardware, instruments (TDK, Murata, Keyence): lower margins than software
  'Tech Hardware': {
    pe: { cheap: 10, fair: 18, expensive: 30 },
    ps: { cheap: 0.5, fair: 1.5, expensive: 4 },
    operatingMargin: { poor: 4, average: 9, good: 15 },
    roe: { poor: 5, average: 10, good: 15 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
  // Chips and chip equipment/materials (Tokyo Electron, Advantest, Tokyo Ohka): cyclical, higher margins
  Semiconductors: {
    pe: { cheap: 12, fair: 22, expensive: 40 },
    ps: { cheap: 1.5, fair: 4, expensive: 10 },
    operatingMargin: { poor: 8, average: 15, good: 25 },
    roe: { poor: 8, average: 14, good: 22 },
    debtToEquity: { low: 0.2, moderate: 0.6, high: 1.2 },
  },
  Technology: {
    pe: { cheap: 15, fair: 25, expensive: 50 },
    ps: { cheap: 2, fair: 5, expensive: 12 },
    operatingMargin: { poor: 5, average: 15, good: 25 },
    roe: { poor: 8, average: 18, good: 30 },
    debtToEquity: { low: 0.2, moderate: 0.8, high: 1.5 },
  },
  'Financial Services': {
    pe: { cheap: 8, fair: 12, expensive: 20 },
    ps: { cheap: 1, fair: 2, expensive: 4 },
    operatingMargin: { poor: 10, average: 20, good: 35 },
    roe: { poor: 6, average: 12, good: 18 },
    debtToEquity: { low: 1.0, moderate: 3.0, high: 6.0 },
  },
  Retail: {
    pe: { cheap: 10, fair: 18, expensive: 35 },
    ps: { cheap: 0.3, fair: 0.7, expensive: 2.0 },
    operatingMargin: { poor: 1, average: 4, good: 8 },
    roe: { poor: 5, average: 12, good: 20 },
    debtToEquity: { low: 0.3, moderate: 1.0, high: 2.0 },
  },
  // Large drug makers (Takeda, Astellas, Daiichi Sankyo): patent cliffs keep fair multiples moderate
  Pharma: {
    pe: { cheap: 10, fair: 16, expensive: 28 },
    ps: { cheap: 1.5, fair: 3, expensive: 6 },
    operatingMargin: { poor: 5, average: 15, good: 25 },
    roe: { poor: 5, average: 10, good: 18 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
  'Pharma/Biotech': {
    pe: { cheap: 15, fair: 25, expensive: 50 },
    ps: { cheap: 3, fair: 7, expensive: 15 },
    operatingMargin: { poor: 5, average: 15, good: 30 },
    roe: { poor: 5, average: 15, good: 25 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
  Energy: {
    pe: { cheap: 8, fair: 14, expensive: 25 },
    ps: { cheap: 0.5, fair: 1.2, expensive: 3.0 },
    operatingMargin: { poor: 3, average: 10, good: 20 },
    roe: { poor: 5, average: 12, good: 20 },
    debtToEquity: { low: 0.3, moderate: 1.0, high: 2.0 },
  },
  Telecom: {
    pe: { cheap: 10, fair: 16, expensive: 28 },
    ps: { cheap: 0.8, fair: 1.5, expensive: 3.5 },
    operatingMargin: { poor: 5, average: 15, good: 25 },
    roe: { poor: 5, average: 12, good: 20 },
    debtToEquity: { low: 0.5, moderate: 1.5, high: 3.0 },
  },
  // Machinery, heavy industry, trading houses, conglomerates (MHI, KHI, Hitachi)
  Industrials: {
    pe: { cheap: 10, fair: 16, expensive: 28 },
    ps: { cheap: 0.4, fair: 1.0, expensive: 2.5 },
    operatingMargin: { poor: 3, average: 7, good: 12 },
    roe: { poor: 5, average: 10, good: 15 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
  // Chemicals, steel, paper (Shin-Etsu)
  'Basic Materials': {
    pe: { cheap: 9, fair: 14, expensive: 24 },
    ps: { cheap: 0.4, fair: 1.0, expensive: 2.5 },
    operatingMargin: { poor: 4, average: 9, good: 15 },
    roe: { poor: 5, average: 9, good: 14 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
  'Consumer Goods': {
    pe: { cheap: 12, fair: 20, expensive: 35 },
    ps: { cheap: 0.8, fair: 1.8, expensive: 4.0 },
    operatingMargin: { poor: 5, average: 12, good: 20 },
    roe: { poor: 8, average: 15, good: 25 },
    debtToEquity: { low: 0.3, moderate: 0.8, high: 1.5 },
  },
};

/** Default/fallback benchmarks for unknown sectors */
const DEFAULT_BENCHMARKS: IndustryBenchmarks = {
  pe: { cheap: 12, fair: 20, expensive: 35 },
  ps: { cheap: 1, fair: 3, expensive: 8 },
  operatingMargin: { poor: 5, average: 12, good: 20 },
  roe: { poor: 8, average: 15, good: 25 },
  debtToEquity: { low: 0.3, moderate: 1.0, high: 2.0 },
};

/**
 * Yahoo industries that map to a benchmark set. Checked before the sector,
 * since Yahoo's sectors are broad (Toyota is "Consumer Cyclical").
 */
const INDUSTRY_ALIASES: ReadonlyArray<[RegExp, string]> = [
  [/^Banks/i, 'Banking'],
  [/^Semiconductor/i, 'Semiconductors'],
  [/Electronic Components|Consumer Electronics|Computer Hardware|Communication Equipment|Scientific & Technical Instruments/i, 'Tech Hardware'],
  [/^Auto (Manufacturers|Parts)/i, 'Auto Manufacturing'],
  [/Retail|Department Stores|Discount Stores|Grocery Stores|Home Improvement/i, 'Retail'],
  [/Drug Manufacturers/i, 'Pharma'],
  [/Biotechnology/i, 'Pharma/Biotech'],
  [/Telecom/i, 'Telecom'],
];

/** Yahoo sectors whose names differ from the benchmark keys. */
const SECTOR_ALIASES: Readonly<Record<string, string>> = {
  Healthcare: 'Pharma/Biotech',
  'Consumer Defensive': 'Consumer Goods',
  'Consumer Cyclical': 'Consumer Goods',
};

/**
 * Which key of a sector table applies to a stock: the first Yahoo industry
 * alias the table has (most specific, e.g. banks within Financial Services),
 * then the exact sector, then the Yahoo sector alias.
 * Shared by the scoring benchmarks and the Japan gate thresholds; the screener's
 * short industry names pass their own `industryAliases` (benchmarks/industryNames.ts).
 */
export function resolveSectorKey(
  sector: string,
  industry: string,
  table: Readonly<Record<string, unknown>>,
  industryAliases: ReadonlyArray<readonly [RegExp, string]> = INDUSTRY_ALIASES
): string | undefined {
  const byIndustry = industryAliases.find(([pattern, key]) => pattern.test(industry) && key in table)?.[1];
  if (byIndustry !== undefined) {return byIndustry;}
  if (sector in table) {return sector;}
  const bySector = SECTOR_ALIASES[sector];
  return bySector !== undefined && bySector in table ? bySector : undefined;
}

/**
 * Get benchmarks for a stock (see resolveSectorKey). Falls back to
 * DEFAULT_BENCHMARKS, e.g. for Industrials and Basic Materials, which have no set yet.
 */
export function getBenchmarksForSector(sector: string, industry = ''): IndustryBenchmarks {
  const key = resolveSectorKey(sector, industry, INDUSTRY_BENCHMARKS);
  return (key !== undefined ? INDUSTRY_BENCHMARKS[key] : undefined) ?? DEFAULT_BENCHMARKS;
}

export { INDUSTRY_BENCHMARKS, DEFAULT_BENCHMARKS };
