import { fetchStockData, type YahooStockData } from '@/lib/services/yahooFinance';
import { fetchStockNews, scoreNews } from '@/lib/services/newsService';
import { fetchFinancialHistory, fetchPriceHistory } from '@/lib/services/financialHistoryService';
import { generateVerdict } from '@/lib/scoring/verdictEngine';
import { findDataWarnings } from '@/lib/formulas/dataWarnings';
import { evaluateBuffett } from '@/lib/scoring/buffettScore';
import { evaluateGraham } from '@/lib/scoring/grahamScore';
import { evaluateLynch } from '@/lib/scoring/lynchScore';
import { scoreMacro } from '@/lib/scoring/macroScore';
import { determineMacroRegime, type MacroRegimeResult } from '@/lib/scoring/macroRegime';
import { runJapanFilter } from '@/lib/scoring/japanFilter';
import { getBenchmarksForSector } from '@/lib/benchmarks/industries';
import { calculateRSI, classifyRSI, calculateSMA, extractCloses } from '@/lib/formulas/rsi';
import { runAdvancedDCFForStock } from '@/lib/formulas/dcfAdvanced';
import { estimateFairValue, isFinancialCompany } from '@/lib/formulas/fairValue';
import { completeBalanceSheet } from '@/lib/formulas/balanceSheet';
import { completeFinancials, withSustainableGrowth } from '@/lib/formulas/statements';
import { withOwnRatios } from '@/lib/formulas/ownRatios';
import { cyclicalEarnings, cyclicalValuationFinancials, isCyclical, normalizedEarnings } from '@/lib/formulas/cyclical';
import { getVerdictLog, getResearchStore, getEdinetStore, getSecStore } from '@/lib/db/instances';
import { appVersion } from '@/lib/appVersion';
import { secFilingFor } from '@/lib/sec/load';
import { applyFiling, type SavedFiling } from '@/lib/edinet/apply';
import { durabilityOf, filingYears } from '@/lib/edinet/durability';
import { secCodeOf } from '@/lib/edinet/client';
import { finishedBars, marketOf } from '@/lib/markets/marketClose';
import { getCompanyResearch, readResearchConfig } from '@/lib/research/getResearch';
import { applyEvents, eventReasons } from '@/lib/research/eventAdjustment';
import type { CompanyResearch, ResearchStatus } from '@/lib/research/types';
import { DEFAULT_ENGINE_PARAMS, type EngineParams } from '@/lib/scoring/params';
import type {
  ChartDataPoint,
  FinancialHistory,
  MacroData,
  NewsArticle,
  StockOverview,
  StockVerdictResponse,
  TechnicalIndicators,
} from '@/types';

/**
 * One analysis pipeline for every place that shows a verdict: the stock page
 * (`/api/stock/[ticker]`) and the Nikkei screener (`/api/screener`). Both call
 * `analyzeStock`, so a ticker gets the same fair value, scores and verdict in
 * both. The only difference is AI research: the stock page may start new
 * research (`research: 'live'`); the screener only reads saved research
 * (`'saved'`), so a scan never spends API budget.
 */

/** Per-stock data fetched from Yahoo. */
export interface StockInputs {
  stockData: YahooStockData;
  financialHistory: FinancialHistory;
  priceHistory: ChartDataPoint[];
  news: NewsArticle[];
}

/** Market data fetched once and shared by every stock in a request or scan. */
export interface MarketInputs {
  macroData: MacroData;
  macroScore: number;
  macroRegime: MacroRegimeResult;
  /** Daily closes of the market index each stock's beta is measured against */
  indexPrices?: IndexPrices;
}

/** Japan: TOPIX, through the NEXT FUNDS TOPIX ETF (1306.T), which Yahoo serves reliably. US: S&P 500. */
export const BETA_INDEX = { JP: '1306.T', US: '^GSPC' } as const;

export interface IndexPrices {
  JP: ChartDataPoint[];
  US: ChartDataPoint[];
  /** USD/JPY daily closes, for the measured yen sensitivity of Tokyo stocks (CALCULATIONS §7.1) */
  FX?: ChartDataPoint[];
}

/** Yahoo symbol of USD/JPY (yen per dollar) */
export const FX_USD_JPY = 'JPY=X';

let indexCache: { at: number; prices: IndexPrices } | null = null;
const INDEX_CACHE_MS = 6 * 60 * 60 * 1000;

/** Index closes for beta, fetched at most every 6 hours (a scan or many page views reuse them). */
export async function fetchIndexPrices(): Promise<IndexPrices> {
  if (indexCache && Date.now() - indexCache.at < INDEX_CACHE_MS) {return indexCache.prices;}
  const [JP, US, FX] = await Promise.all([
    fetchPriceHistory(BETA_INDEX.JP).catch(() => []),
    fetchPriceHistory(BETA_INDEX.US).catch(() => []),
    fetchPriceHistory(FX_USD_JPY).catch(() => []),
  ]);
  const prices = { JP, US, FX };
  if (JP.length > 0 && US.length > 0) {indexCache = { at: Date.now(), prices };}
  return prices;
}

/** Everything the stock page returns, except the AI narrative (stock page only). */
export type StockAnalysis = Omit<StockVerdictResponse, 'aiNarrative'>;

import { companyDrivers } from '@/lib/drivers/companyDrivers';
import { yenSensitivity } from '@/lib/drivers/yenSensitivity';
import { valueMeasures } from '@/lib/formulas/valueMeasures';
import { financialArmOf } from '@/lib/scoring/financialArms';
export { normalizeTicker } from '@/lib/tickers';

/**
 * The price a verdict is judged on (CALCULATIONS §1.1): the last finished
 * close (today's bar is ignored until the market closes), or the live price
 * when there is no price history. Also returns the finished bars.
 */
export function decisionPriceFor(priceHistory: ChartDataPoint[], livePrice: number, ticker: string, now: Date = new Date()) {
  const closedHistory = finishedBars(priceHistory, marketOf(ticker), now);
  const lastBar = closedHistory.at(-1);
  const decisionPrice = lastBar && lastBar.close > 0
    ? { price: lastBar.close, date: lastBar.date.slice(0, 10), live: false }
    : { price: livePrice, date: null, live: true };
  return { closedHistory, decisionPrice };
}

/** The latest annual report saved for a Tokyo ticker by `npm run edinet-check`, or null (never downloads). */
export async function savedFilingFor(ticker: string): Promise<SavedFiling | null> {
  if (!ticker.toUpperCase().endsWith('.T')) {return null;}
  const sec = secCodeOf(ticker);
  try {
    const store = sec ? await getEdinetStore() : null;
    const saved = sec && store ? await store.latestSavedAnnual(sec) : null;
    return saved ? { ...saved, source: 'EDINET' } : null;
  } catch {
    return null;
  }
}

/**
 * The official annual figures for a ticker: Tokyo → the saved EDINET report;
 * US → the latest 10-K from SEC EDGAR (cached 7 days, fetched when stale;
 * CALCULATIONS §2.4). Null for anything else or when unavailable.
 */
export async function officialFilingFor(ticker: string): Promise<SavedFiling | null> {
  if (ticker.toUpperCase().endsWith('.T')) {return savedFilingFor(ticker);}
  const store = await getSecStore();
  if (!store) {return null;}
  const filing = await secFilingFor(ticker, store);
  return filing ? { ...filing, source: 'SEC' } : null;
}

export async function fetchStockInputs(ticker: string): Promise<StockInputs> {
  const [stockData, news, financialHistory, priceHistory] = await Promise.all([
    fetchStockData(ticker),
    fetchStockNews(ticker),
    fetchFinancialHistory(ticker),
    fetchPriceHistory(ticker),
  ]);
  return { stockData, news, financialHistory, priceHistory };
}

export function marketInputs(macroData: MacroData, indexPrices?: IndexPrices): MarketInputs {
  return { macroData, macroScore: scoreMacro(macroData), macroRegime: determineMacroRegime(macroData), indexPrices };
}

/** RSI, moving averages and the 52-week position from daily closes. */
export function technicalIndicatorsFor(
  priceHistory: ChartDataPoint[],
  overview: Pick<StockOverview, 'currentPrice' | 'fiftyTwoWeekHigh' | 'fiftyTwoWeekLow'>
): TechnicalIndicators {
  const closes = extractCloses(priceHistory);
  const rsi = calculateRSI(closes);
  const sma50 = calculateSMA(closes, 50);
  const sma200 = calculateSMA(closes, 200);
  const price = overview.currentPrice;
  const high = overview.fiftyTwoWeekHigh;
  const low = overview.fiftyTwoWeekLow;
  return {
    rsi,
    rsiSignal: rsi !== null ? classifyRSI(rsi) : null,
    fiftyTwoWeekPosition: high > low ? Math.round(((price - low) / (high - low)) * 100) : null,
    sma50,
    sma200,
    trendVsSma50: sma50 !== null ? (price > sma50 ? 'above' : 'below') : null,
    trendVsSma200: sma200 !== null ? (price > sma200 ? 'above' : 'below') : null,
  };
}

export async function analyzeStock(
  ticker: string,
  inputs: StockInputs,
  market: MarketInputs,
  opts: {
    /** 'live': may start new AI research (stock page). 'saved': saved research only (screener). */
    research: 'live' | 'saved';
    /** Sector to use when Yahoo gives none (the screener's list has one per ticker) */
    sectorHint?: string;
    /** Clock for the decision price (tests) */
    now?: Date;
    /** Official annual report to correct Yahoo's statements with; default: the one saved for the ticker (Tokyo only) */
    filing?: SavedFiling | null;
    /** Weights and thresholds for the verdict (default DEFAULT_ENGINE_PARAMS); the snapshot passes the split model to compare */
    engineParams?: EngineParams;
    /** Keeps live research going after the response is sent (the stock route passes Next's `after`) */
    keepAlive?: (work: Promise<unknown>) => void;
  }
): Promise<StockAnalysis> {
  const { stockData, priceHistory, news } = inputs;
  // Official figures (Tokyo: latest annual securities report on EDINET; US:
  // latest 10-K on SEC EDGAR) replace Yahoo's where the two disagree
  // (since 2026-12-10, CALCULATIONS §2.3.1, §2.4)
  const filing = opts.filing !== undefined ? opts.filing : await officialFilingFor(ticker);
  // A filing is used only in the statements' own currency (an ADR's 20-F never qualifies)
  const statementCurrency = stockData.overview.financialCurrency || stockData.overview.currency;
  const { history: financialHistory, corrections: filingCorrections } = applyFiling(inputs.financialHistory, filing, statementCurrency);
  // Five-year record from the same report (CALCULATIONS §2.3.2)
  const durability = durabilityOf(filing, DEFAULT_ENGINE_PARAMS, statementCurrency);
  const { macroData, macroScore, macroRegime } = market;
  const { incomeStatement, calendarData, analystConsensus } = stockData;
  const liveOverview = stockData.overview;
  const sector = liveOverview.sector || opts.sectorHint || '';

  // Decision price (owner, 2026-12-10; CALCULATIONS §1.1): the verdict is
  // judged on the last finished close, not the live price, so it gives the
  // same answer at any time of the day. The live price is only displayed.
  const { closedHistory, decisionPrice } = decisionPriceFor(priceHistory, liveOverview.currentPrice, liveOverview.ticker || ticker, opts.now);
  const overview: StockOverview = { ...liveOverview, currentPrice: decisionPrice.price };

  // Yahoo's snapshot has no balance sheet any more; take it from the statements
  const balanceSheet = completeBalanceSheet(stockData.balanceSheet, financialHistory);
  // Free cash flow from the annual statements; EPS from the last four quarters
  // (checked against the annual statement); then every ratio we can calculate
  // ourselves, each compared with Yahoo's (DATA_PLAN.md)
  const completed = completeFinancials(stockData.financials, financialHistory, overview);
  const own = withOwnRatios({
    financials: completed,
    yahoo: stockData.financials,
    history: financialHistory,
    balanceSheet,
    quote: overview,
    epsBasis: completed.epsBasis ?? 'yahoo',
    prices: priceHistory,
    indexPrices: market.indexPrices?.[ticker.endsWith('.T') ? 'JP' : 'US'],
  });
  const reportedFinancials = own.financials;
  const newsScore = scoreNews(news);
  const benchmarks = getBenchmarksForSector(sector, overview.industry);
  const technicalIndicators = technicalIndicatorsFor(closedHistory, overview);

  // Cyclical industries are valued on the lower of trailing EPS and average
  // earnings over the cycle, with no forecasts and zero growth (cyclical.ts)
  const cyclical = isCyclical(overview)
    ? cyclicalEarnings(reportedFinancials.eps, normalizedEarnings(financialHistory, overview.sharesOutstanding, filingYears(filing, statementCurrency)))
    : null;
  const valuationFinancials = cyclical ? cyclicalValuationFinancials(reportedFinancials, cyclical) : reportedFinancials;
  const dcfAnalysis = runAdvancedDCFForStock(
    overview, valuationFinancials, balanceSheet, financialHistory, macroData,
    cyclical ? { cyclical } : undefined
  );
  // From here on, growth and PEG use the DCF's conservative growth (not one quarter's jump)
  const financials = withSustainableGrowth(reportedFinancials, dcfAnalysis.growthRate);
  const modelEstimate = estimateFairValue({
    overview,
    financials: cyclical ? withSustainableGrowth(valuationFinancials, dcfAnalysis.growthRate) : financials,
    history: financialHistory,
    dcf: dcfAnalysis,
    benchmarks,
  });

  // AI research on known company events. Sourced negative events lower the
  // fair value by fixed rules (eventAdjustment.ts).
  const currentYear = new Date().getUTCFullYear();
  const isBank = modelEstimate.method === 'pb-roe';
  const impliedGrowth = isBank ? null : dcfAnalysis.impliedGrowthRate ?? null;
  const modelGrowth = isBank ? null : dcfAnalysis.growthRate;
  const store = await getResearchStore();
  let researchStatus: ResearchStatus;
  let research: CompanyResearch | null;
  if (opts.research === 'live' && store) {
    try {
      const outcome = await getCompanyResearch(
        {
          ticker: overview.ticker, name: overview.name, industry: overview.industry, currency: overview.currency,
          currentYear, impliedGrowth, modelGrowth, eps: financials.eps,
          forwardEps: financials.forwardEps ?? null, nextYearEps: financials.nextYearEps ?? null,
        },
        { store, config: readResearchConfig(), ...(opts.keepAlive ? { keepAlive: opts.keepAlive } : {}) }
      );
      researchStatus = outcome.status;
      research = outcome.research;
    } catch (err) {
      // The database went down after start-up: the verdict goes on without research (CALCULATIONS §9)
      console.error(`[research] ${overview.ticker}: research store failed`, err);
      researchStatus = 'error';
      research = null;
    }
  } else {
    // Saved research only: free, and the same events the stock page used
    research = store ? await store.latest(overview.ticker).catch(() => null) : null;
    researchStatus = research ? 'cached' : store ? 'disabled' : 'error';
  }
  const events = research?.events ?? [];
  const eventAdjustment = applyEvents(modelEstimate, events, dcfAnalysis.wacc ?? 0.08, currentYear);
  const fairValueEstimate = eventAdjustment.estimate;

  const financialCompany = isFinancialCompany(overview);
  const dataWarnings = findDataWarnings({ checks: own.checks, financials: reportedFinancials, history: financialHistory, financialCompany });
  const japanFilter = runJapanFilter(
    ticker,
    financials,
    { cash: balanceSheet.cash, totalDebt: balanceSheet.totalDebt },
    sector,
    overview.industry
  );
  const verdict = generateVerdict({
    financials,
    balanceSheet,
    price: overview.currentPrice,
    industryBenchmarks: benchmarks,
    sector,
    macroScore,
    newsScore,
    technicalIndicators,
    dcfFairValuePerShare: fairValueEstimate.value,
    sharesOutstanding: overview.sharesOutstanding,
    currencyMismatch: dcfAnalysis.currencyMismatch != null,
    requiredMosBonus: macroRegime.marginOfSafetyBonus / 100,
    nonOperatingEarnings: fairValueEstimate.unavailableReason === 'non-operating-earnings',
    bearFairValuePerShare: fairValueEstimate.bear,
    financialCompany,
    financialArm: financialArmOf(ticker),
    marketRegime: macroRegime.regime,
    dataWarnings,
    equityToAssets: balanceSheet.totalAssets > 0 ? balanceSheet.shareholderEquity / balanceSheet.totalAssets : null,
    uncertainValue:
      fairValueEstimate.method === 'dcf-earnings' || fairValueEstimate.adjustment === 'capped' || eventAdjustment.severe,
    growthCapped: Boolean(dcfAnalysis.growthCapped),
    impliedGrowth,
    modelGrowth,
    extraReasons: eventReasons(eventAdjustment, events),
    durability,
    japanGates: japanFilter.gates,
    ...(opts.engineParams ? { engineParams: opts.engineParams } : {}),
  });

  // Investor lenses (side cards): business fit + price against each lens's own value
  const lensMarket = ticker.endsWith('.T') ? 'JP' : 'US';
  const price = overview.currentPrice;
  // Lens values come from statement amounts and earnings: meaningless when the
  // statements use another currency than the price (ADRs) or the profit isn't from operations
  const lensValuesUsable = fairValueEstimate.unavailableReason === null;
  const buffett = evaluateBuffett(financials, {
    // Buffett's intrinsic value is the verdict's fair value: one estimate for the whole page
    fairValue: lensValuesUsable ? fairValueEstimate.value : null,
    currentPrice: price,
    market: lensMarket,
  });
  const graham = evaluateGraham(
    financials,
    balanceSheet,
    { currentPrice: price, sharesOutstanding: overview.sharesOutstanding },
    { history: financialHistory, fairPe: benchmarks.pe.fair, valuesUsable: lensValuesUsable }
  );
  const lynch = evaluateLynch(financials, balanceSheet, { currentPrice: price, valuesUsable: lensValuesUsable });


  return {
    overview: liveOverview,
    decisionPrice,
    financials,
    balanceSheet,
    incomeStatement,
    verdict,
    investorVerdicts: { buffett, graham, lynch },
    news,
    macroData,
    macroRegime,
    calendarData,
    financialHistory,
    priceHistory,
    analystConsensus,
    technicalIndicators,
    dcfAnalysis,
    fairValueEstimate,
    dataChecks: own.checks,
    // FCF yield, EV/EBIT, P/E vs its own history, P/B under 1 (display only, CALCULATIONS §7.4)
    valueMeasures: valueMeasures({
      ticker,
      price: overview.currentPrice,
      sharesOutstanding: overview.sharesOutstanding,
      freeCashFlow: financials.freeCashFlow,
      peRatio: financials.peRatio,
      pbRatio: financials.pbRatio,
      balanceSheet,
      history: financialHistory,
      priceHistory: closedHistory,
      financialCompany,
      currencyMismatch: dcfAnalysis.currencyMismatch != null,
    }),
    filingCorrections,
    durability,
    japanFilter,
    drivers: {
      ...companyDrivers({ sector: liveOverview.sector, industry: liveOverview.industry, debtToEquity: financials.debtToEquity }),
      // Measured on the stock's own prices, Tokyo stocks only (display, CALCULATIONS §7.1)
      yen: ticker.endsWith('.T') ? yenSensitivity(priceHistory, market.indexPrices?.JP, market.indexPrices?.FX) : null,
    },
    research: {
      status: researchStatus,
      researchedAt: research?.researchedAt ?? null,
      model: research?.model ?? null,
      summary: research?.summary ?? null,
      events,
      appliedTitles: eventAdjustment.applied.map((a) => a.event.title),
      valueFactor: eventAdjustment.factor,
    },
  };
}

/**
 * Decision journal: records the verdict and what it was based on. Never
 * throws; returns the verdict's id, or null when the log is off or saving failed.
 */
export async function logVerdict(
  analysis: StockAnalysis,
  source: 'full' | 'screener',
  /** The weights and thresholds the verdict was made with (pass them when they weren't the defaults) */
  params: EngineParams = DEFAULT_ENGINE_PARAMS
): Promise<number | null> {
  const { overview, verdict, fairValueEstimate: fv, macroRegime } = analysis;
  try {
    const log = await getVerdictLog();
    if (!log) {return null;}
    return await log.save({
      stock: {
        ticker: overview.ticker, name: overview.name, sector: overview.sector, industry: overview.industry,
        currency: overview.currency, financialCurrency: overview.financialCurrency,
      },
      source,
      price: analysis.decisionPrice.price,
      dataAsOf: analysis.decisionPrice.date,
      verdict,
      fairValue: { bear: fv.bear, bull: fv.bull, method: fv.method, note: fv.unavailableReason ?? fv.adjustment },
      regime: macroRegime.regime,
      regimeMosBonus: macroRegime.marginOfSafetyBonus / 100,
      params,
      appVersion: appVersion(),
      inputs: {
        financials: analysis.financials,
        balanceSheet: analysis.balanceSheet,
        dcf: analysis.dcfAnalysis,
        technicals: analysis.technicalIndicators,
        macro: analysis.macroData,
        research: analysis.research,
      },
    });
  } catch (err) {
    console.error('[verdict log] save failed:', err);
    return null;
  }
}
