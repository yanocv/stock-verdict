import { describe, it, expect } from 'vitest';
import { ROUTES, simulatorHref, stockHref } from './routes';

describe('routes', () => {
  it('opens a stock on the home page', () => {
    expect(stockHref('7203.T')).toBe('/?ticker=7203.T');
    expect(stockHref('BRK B')).toBe('/?ticker=BRK+B');
  });

  it('prefills the simulator', () => {
    expect(simulatorHref({ ticker: 'AAPL', currency: 'USD', buy: '190' })).toBe('/simulator?ticker=AAPL&currency=USD&buy=190');
  });

  it('keeps every path absolute', () => {
    for (const path of Object.values(ROUTES)) {
      expect(path.startsWith('/')).toBe(true);
    }
  });
});
