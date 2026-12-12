import type { FinancialHistory, FinancialPeriod } from '@/types';

export interface StatementRow {
  labelKey: string;
  key: keyof FinancialPeriod;
  format: 'currency' | 'number';
  decimals?: number;
  indent?: boolean;
}

const INCOME_ROWS: StatementRow[] = [
  { labelKey: 'fsRevenue', key: 'revenue', format: 'currency' },
  { labelKey: 'fsGrossProfit', key: 'grossProfit', format: 'currency', indent: true },
  { labelKey: 'fsOperatingIncome', key: 'operatingIncome', format: 'currency', indent: true },
  { labelKey: 'fsEbitda', key: 'ebitda', format: 'currency', indent: true },
  { labelKey: 'fsNetIncome', key: 'netIncome', format: 'currency' },
  { labelKey: 'fsEpsBasic', key: 'eps', format: 'number', decimals: 2 },
  { labelKey: 'fsEpsDiluted', key: 'epsDiluted', format: 'number', decimals: 2 },
];

const BALANCE_ROWS: StatementRow[] = [
  { labelKey: 'fsCash', key: 'cash', format: 'currency' },
  { labelKey: 'fsCurrentAssets', key: 'totalCurrentAssets', format: 'currency' },
  { labelKey: 'fsTotalAssets', key: 'totalAssets', format: 'currency' },
  { labelKey: 'fsCurrentLiabilities', key: 'totalCurrentLiabilities', format: 'currency' },
  { labelKey: 'fsTotalLiabilities', key: 'totalLiabilities', format: 'currency' },
  { labelKey: 'fsLongTermDebt', key: 'longTermDebt', format: 'currency', indent: true },
  { labelKey: 'fsTotalDebt', key: 'totalDebt', format: 'currency', indent: true },
  { labelKey: 'fsEquity', key: 'shareholderEquity', format: 'currency' },
  { labelKey: 'fsRetainedEarnings', key: 'retainedEarnings', format: 'currency', indent: true },
];

const CASHFLOW_ROWS: StatementRow[] = [
  { labelKey: 'fsOperatingCashFlow', key: 'operatingCashFlow', format: 'currency' },
  { labelKey: 'fsCapex', key: 'capitalExpenditures', format: 'currency', indent: true },
  { labelKey: 'fsFreeCashFlow', key: 'freeCashFlow', format: 'currency' },
  { labelKey: 'fsDividendsPaid', key: 'dividendsPaid', format: 'currency', indent: true },
];

export type StatementKind = 'income' | 'balance' | 'cashflow';
export type Frequency = 'annual' | 'quarterly';

/** The three statements: tab label, rows, and where their periods are in the history */
export const STATEMENTS: {
  kind: StatementKind;
  labelKey: string;
  rows: StatementRow[];
  periods: Record<Frequency, keyof FinancialHistory>;
}[] = [
  { kind: 'income', labelKey: 'fsIncome', rows: INCOME_ROWS, periods: { annual: 'incomeAnnual', quarterly: 'incomeQuarterly' } },
  { kind: 'balance', labelKey: 'fsBalance', rows: BALANCE_ROWS, periods: { annual: 'balanceAnnual', quarterly: 'balanceQuarterly' } },
  { kind: 'cashflow', labelKey: 'fsCashFlow', rows: CASHFLOW_ROWS, periods: { annual: 'cashFlowAnnual', quarterly: 'cashFlowQuarterly' } },
];
