import { describe, it, expect } from 'vitest';
import { vsIndex } from './vsIndex';

const closes = (pairs: [string, number][]) => pairs.map(([date, close]) => ({ date: `${date}T06:00:00.000Z`, close }));
const topix = closes([['2026-06-01', 2000], ['2026-06-02', 2020], ['2026-06-05', 2100], ['2026-12-24', 2200]]);
const spx = closes([['2026-03-02', 5000], ['2026-12-24', 5500]]);

describe('vsIndex (open positions against TOPIX / S&P 500 since the buy date)', () => {
  it('compares each position with its own market over the same days', () => {
    const r = vsIndex(
      [
        { ticker: '7203.T', buyPrice: 3000, sharesHeld: 100, boughtOn: '2026-06-02', price: 3450 },
        { ticker: 'AAPL', buyPrice: 200, sharesHeld: 10, boughtOn: '2026-03-02', price: 210 },
      ],
      { JP: topix, US: spx }
    );
    const toyota = r.positions.find((p) => p.ticker === '7203.T')!;
    expect(toyota.market).toBe('JP');
    expect(toyota.gainPct).toBeCloseTo(0.15, 10);
    expect(toyota.indexPct).toBeCloseTo(2200 / 2020 - 1, 10);
    expect(toyota.diff).toBeCloseTo(0.15 - (2200 / 2020 - 1), 10);
    const apple = r.positions.find((p) => p.ticker === 'AAPL')!;
    expect(apple).toMatchObject({ market: 'US' });
    expect(apple.diff).toBeCloseTo(0.05 - 0.1, 10);
  });

  it('starts from the last close before a weekend or holiday buy date', () => {
    const r = vsIndex([{ ticker: '7203.T', buyPrice: 100, sharesHeld: 100, boughtOn: '2026-06-04', price: 100 }], { JP: topix });
    expect(r.positions[0]!.indexPct).toBeCloseTo(2200 / 2020 - 1, 10);
  });

  it('weights the market total by what was paid', () => {
    const r = vsIndex(
      [
        { ticker: '7203.T', buyPrice: 1000, sharesHeld: 300, boughtOn: '2026-06-01', price: 1100 }, // cost 300k, +10%
        { ticker: '6758.T', buyPrice: 1000, sharesHeld: 100, boughtOn: '2026-06-01', price: 900 }, // cost 100k, −10%
      ],
      { JP: topix }
    );
    expect(r.markets).toHaveLength(1);
    expect(r.markets[0]!.gainPct).toBeCloseTo(0.05, 10);
    expect(r.markets[0]!.indexPct).toBeCloseTo(0.1, 10);
    expect(r.markets[0]!.positions).toBe(2);
  });

  it('leaves out positions without a price, or bought before the index history starts, or without index data', () => {
    const r = vsIndex(
      [
        { ticker: '7203.T', buyPrice: 1000, sharesHeld: 100, boughtOn: '2026-06-01', price: null },
        { ticker: '6758.T', buyPrice: 1000, sharesHeld: 100, boughtOn: '2020-01-06', price: 900 },
        { ticker: 'MSFT', buyPrice: 400, sharesHeld: 5, boughtOn: '2026-06-01', price: 420 },
      ],
      { JP: topix }
    );
    expect(r).toEqual({ positions: [], markets: [] });
  });
});
