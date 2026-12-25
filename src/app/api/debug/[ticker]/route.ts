 
import type { NextRequest} from 'next/server';
import { NextResponse } from 'next/server';
import { isTickerShape, normalizeTicker } from '@/lib/tickers';
import { fetchFinancialHistory, fetchPriceHistory } from '@/lib/services/financialHistoryService';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  // Raw data dumps are for local debugging only — never expose in production.
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { ticker } = await params;
  const t = normalizeTicker(ticker);
  if (!isTickerShape(t)) {
    return NextResponse.json({ error: 'Not a ticker', code: 'not_found' }, { status: 400 });
  }

  const [history, priceHistory] = await Promise.all([
    fetchFinancialHistory(t),
    fetchPriceHistory(t),
  ]);

  return NextResponse.json({
    ticker: t,
    priceHistoryCount: priceHistory.length,
    priceHistorySample: priceHistory.slice(0, 3),
    incomeAnnualCount: history.incomeAnnual.length,
    incomeAnnualSample: history.incomeAnnual.slice(0, 2),
    incomeQuarterlyCount: history.incomeQuarterly.length,
    balanceAnnualCount: history.balanceAnnual.length,
    balanceAnnualSample: history.balanceAnnual.slice(0, 2),
    cashFlowAnnualCount: history.cashFlowAnnual.length,
    cashFlowAnnualSample: history.cashFlowAnnual.slice(0, 2),
  });
}