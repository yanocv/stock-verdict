/** Quick sell prices, as a change from the buy price ("Sell at" chips); −20% = the default stop */
export const SELL_PRESETS = [-0.2, -0.1, 0.1, 0.25, 0.5] as const;

/** Starting USD/JPY rate in the form (the user types their own) */
export const DEFAULT_FX = '150';

/** Shares in the form when the page opens without a link from a stock check */
export const DEFAULT_SHARES = '100';

/** "Fill in an example" on the empty result: a Japanese stock in a taxable account */
export const EXAMPLE_TRADE = {
  account: 'taxable',
  currency: 'JPY',
  shares: '100',
  buyPrice: '2000',
  sellPrice: '2500',
  dividend: '60',
  fee: '0',
} as const;

/** Currency signs shown inside the price fields */
export const CURRENCY_SIGN = { JPY: '¥', USD: '$' } as const;
