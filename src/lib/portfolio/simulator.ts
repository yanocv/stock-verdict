/**
 * Simulator (ENGINE_SPEC 5q, CALCULATIONS §11.3): arithmetic on the user's own
 * numbers — buy N shares at one price, sell at another, collect dividends —
 * in yen, before and after Japanese tax. Never a forecast or a recommendation
 * (FIEA). Pure.
 */

export const SIM_TAX = {
  /** Japanese tax on listed-stock gains and dividends in a taxable account: 15.315% national (incl. reconstruction tax) + 5% local */
  taxable: 0.20315,
  nisa: 0,
  /** US tax withheld on dividends of US stocks; not refunded inside NISA */
  usWithholding: 0.1,
};

export type SimAccount = 'taxable' | 'nisa';

export interface SimInput {
  shares: number;
  /** In the stock's currency */
  buyPrice: number;
  sellPrice: number;
  /** Dividends per share received over the whole holding, in the stock's currency (before tax) */
  dividendPerShare: number;
  /** Broker's fee per trade (buy and sell each), in yen */
  feePerTrade: number;
  account: SimAccount;
  currency: 'JPY' | 'USD';
  /** Yen per dollar at the buy and at the sell (US stocks; dividends at the sell rate) */
  fxBuy?: number;
  fxSell?: number;
}

export interface SimResult {
  costJpy: number;
  proceedsJpy: number;
  feesJpy: number;
  /** Proceeds − cost − fees, before tax (includes the exchange-rate effect for US stocks) */
  gainJpy: number;
  dividendsJpy: number;
  usWithholdingJpy: number;
  /** Japanese tax on a positive gain and on dividends (taxable account only) */
  taxJpy: number;
  /** Gain + dividends − US withholding − Japanese tax */
  netJpy: number;
  /** netJpy ÷ (cost + buy fee) */
  netPct: number;
  /** Sell price (stock currency, at the sell exchange rate) where gain = 0 after both fees, dividends left out */
  breakEvenPrice: number;
}

export function simulate(i: SimInput): SimResult | null {
  const fxBuy = i.currency === 'USD' ? i.fxBuy ?? 0 : 1;
  const fxSell = i.currency === 'USD' ? i.fxSell ?? 0 : 1;
  if (!(i.shares > 0) || !(i.buyPrice > 0) || !(i.sellPrice >= 0) || !(fxBuy > 0) || !(fxSell > 0) || i.dividendPerShare < 0 || i.feePerTrade < 0) {
    return null;
  }
  const rate = i.account === 'taxable' ? SIM_TAX.taxable : SIM_TAX.nisa;
  const costJpy = i.shares * i.buyPrice * fxBuy;
  const proceedsJpy = i.shares * i.sellPrice * fxSell;
  const feesJpy = 2 * i.feePerTrade;
  const gainJpy = proceedsJpy - costJpy - feesJpy;
  const dividendsJpy = i.shares * i.dividendPerShare * fxSell;
  const usWithholdingJpy = i.currency === 'USD' ? dividendsJpy * SIM_TAX.usWithholding : 0;
  // Japanese tax on dividends applies to what is left after US withholding; a loss pays no tax (offsetting other gains not modelled)
  const taxJpy = rate * (Math.max(0, gainJpy) + (dividendsJpy - usWithholdingJpy));
  const netJpy = gainJpy + dividendsJpy - usWithholdingJpy - taxJpy;
  return {
    costJpy,
    proceedsJpy,
    feesJpy,
    gainJpy,
    dividendsJpy,
    usWithholdingJpy,
    taxJpy,
    netJpy,
    netPct: netJpy / (costJpy + i.feePerTrade),
    breakEvenPrice: (costJpy + feesJpy) / (i.shares * fxSell),
  };
}
