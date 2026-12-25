/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NextRequest} from 'next/server';
import { NextResponse } from 'next/server';
import { isTickerShape, normalizeTicker } from '@/lib/tickers';
import { yf } from '@/lib/services/yahooFinance';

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

  const result: any = await yf.quoteSummary(t, {
    modules: [
      'incomeStatementHistory' as const,
      'balanceSheetHistory' as const,
      'cashflowStatementHistory' as const,
    ],
  });

  const firstIncome = result?.incomeStatementHistory?.incomeStatementHistory?.[0] ?? null;
  const firstBalance = result?.balanceSheetHistory?.balanceSheetStatements?.[0] ?? null;
  const firstCashflow = result?.cashflowStatementHistory?.cashflowStatements?.[0] ?? null;

  return NextResponse.json({
    incomeKeys: firstIncome ? Object.keys(firstIncome) : [],
    incomeRaw: firstIncome,
    balanceKeys: firstBalance ? Object.keys(firstBalance) : [],
    balanceRaw: firstBalance,
    cashflowKeys: firstCashflow ? Object.keys(firstCashflow) : [],
    cashflowRaw: firstCashflow,
  });
}