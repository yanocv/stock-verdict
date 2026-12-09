// @vitest-environment node
import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { fetchMacroData } from '@/lib/services/macroService';
import { analyzeStock, fetchIndexPrices, fetchStockInputs, marketInputs } from '@/lib/analysis/analyzeStock';
import { yf } from '@/lib/services/yahooFinance';

it('probe 5706', async () => {
  const [m, ix] = await Promise.all([fetchMacroData(), fetchIndexPrices()]);
  const i = await fetchStockInputs('5706.T');
  const a = await analyzeStock('5706.T', i, marketInputs(m, ix), { research: 'saved' });
  const h = i.financialHistory;
  const f = i.stockData.financials;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chart: any = await (yf as any).chart('5706.T', { period1: '2024-06-01', interval: '1mo', events: 'split|div' });
  writeFileSync('C:/Users/hayat/AppData/Local/Temp/claude/f2e6b0fe98d6571e/8f7a1c34-21de-4d63-bea3-b7b301b82a20/scratchpad/5706.json', JSON.stringify({
    overview: { price: i.stockData.overview.currentPrice, shares: i.stockData.overview.sharesOutstanding, industry: i.stockData.overview.industry, sector: i.stockData.overview.sector },
    yahoo: { eps: f.eps, forwardEps: f.forwardEps, nextYearEps: f.nextYearEps, analysts: f.forwardEpsAnalysts, pe: f.peRatio, pb: f.pbRatio, div: f.dividendPerShare },
    splits: chart.events?.splits, monthly: chart.quotes.map((q: { date: Date; close: number }) => [String(q.date).slice(4, 15), Math.round(q.close)]),
    income: h.incomeAnnual.map(p => [p.endDate?.slice(0, 10), p.revenue, p.netIncome, p.operatingIncome, p.eps]),
    incomeQ: h.incomeQuarterly.map(p => [p.endDate?.slice(0, 10), p.netIncome, p.eps]),
    cash: h.cashFlowAnnual.map(p => [p.endDate?.slice(0, 10), p.operatingCashFlow, p.capitalExpenditures, p.freeCashFlow]),
    balance: h.balanceAnnual.map(p => [p.endDate?.slice(0, 10), p.sharesOutstanding, p.shareholderEquity]),
    ours: { eps: a.financials.eps, epsBasis: a.financials.epsBasis, pe: a.financials.peRatio, pb: a.financials.pbRatio, roe: a.financials.roe },
    dcf: { growth: a.dcfAnalysis?.growthRate, basis: a.dcfAnalysis?.cashFlowBasis, cyclical: a.dcfAnalysis?.cyclical, wacc: a.dcfAnalysis?.wacc, implied: a.dcfAnalysis?.impliedGrowthRate },
    fv: a.fairValueEstimate, verdict: { rec: a.verdict.recommendation, buy: a.verdict.suggestedBuyPrice, warn: a.verdict.dataWarnings, checks: a.dataChecks, bear: a.verdict.reasons.bearish },
  }, null, 1));
}, 120000);
