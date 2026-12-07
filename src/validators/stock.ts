import { z } from 'zod';

export const StockOverviewSchema = z.object({
  ticker: z.string().min(1).max(10),
  name: z.string().min(1),
  sector: z.string(),
  industry: z.string(),
  marketCap: z.number().nonnegative(),
  currentPrice: z.number().positive(),
  currency: z.string().length(3),
  exchange: z.string(),
  fiftyTwoWeekHigh: z.number().positive(),
  fiftyTwoWeekLow: z.number().positive(),
  sharesOutstanding: z.number().positive(),
  capSize: z.enum(['large', 'mid', 'small']),
});

export const FinancialMetricsSchema = z.object({
  eps: z.number().nullable(),
  roe: z.number().nullable(),
  netProfitMargin: z.number().nullable(),
  peRatio: z.number().nullable(),
  psRatio: z.number().nullable(),
  pegRatio: z.number().nullable(),
  pbRatio: z.number().nullable(),
  debtToEquity: z.number().nullable(),
  currentRatio: z.number().nullable(),
  freeCashFlow: z.number().nullable(),
  operatingMargin: z.number().nullable(),
  revenueGrowth: z.number().nullable(),
  epsGrowth: z.number().nullable(),
  dividendYield: z.number().nullable(),
  dividendPerShare: z.number().nullable().optional(),
  epsBasis: z.enum(['ttm', 'annual', 'yahoo']).optional(),
  dividendPerSharePaid: z.number().nullable().optional(),
  dividendStatus: z.enum(['agree', 'raised', 'replaced', 'disagree']).optional(),
  dividendPerShareYahoo: z.number().nullable().optional(),
  payoutRatio: z.number().nullable(),
  beta: z.number().nullable(),
  forwardEps: z.number().nullable().optional(),
  forwardEpsAnalysts: z.number().nullable().optional(),
  nextYearEps: z.number().nullable().optional(),
});

export const BalanceSheetSchema = z.object({
  totalCurrentAssets: z.number(),
  totalCurrentLiabilities: z.number(),
  totalAssets: z.number(),
  totalLiabilities: z.number(),
  shareholderEquity: z.number(),
  longTermDebt: z.number().nonnegative(),
  totalDebt: z.number().nonnegative(),
  cash: z.number().nonnegative(),
  retainedEarnings: z.number(),
});

export const IncomeStatementSchema = z.object({
  revenue: z.number(),
  operatingIncome: z.number(),
  netIncome: z.number(),
  eps: z.number(),
  ebitda: z.number(),
});

const IndexTrendSchema = z.object({
  vsSma200Pct: z.number(),
  drawdownPct: z.number(),
});

export const MacroDataSchema = z.object({
  bojRate: z.number().nullable(),
  fedRate: z.number().nullable(),
  usdJpy: z.number().nullable(),
  oilPrice: z.number().nullable(),
  goldPrice: z.number().nullable(),
  nikkei225: z.number().nullable(),
  sp500: z.number().nullable(),
  vix: z.number().nullable(),
  usTenYearYield: z.number().nullable(),
  jgbTenYearYield: z.number().nullable(),
  sp500Trend: IndexTrendSchema.nullable(),
  nikkeiTrend: IndexTrendSchema.nullable(),
});

export const NewsArticleSchema = z.object({
  title: z.string(),
  source: z.string(),
  url: z.string().url(),
  publishedAt: z.string(),
  summary: z.string().nullable(),
  sentiment: z.enum(['positive', 'neutral', 'negative']).nullable(),
  sentimentScore: z.number().min(-1).max(1).nullable(),
  relevance: z.number().min(0).max(1),
});

export type StockOverviewInput = z.infer<typeof StockOverviewSchema>;
export type FinancialMetricsInput = z.infer<typeof FinancialMetricsSchema>;
export type BalanceSheetInput = z.infer<typeof BalanceSheetSchema>;
export type IncomeStatementInput = z.infer<typeof IncomeStatementSchema>;
export type MacroDataInput = z.infer<typeof MacroDataSchema>;
export type NewsArticleInput = z.infer<typeof NewsArticleSchema>;
