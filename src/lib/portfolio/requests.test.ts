import { describe, it, expect } from 'vitest';
import { isCalendarDate, latestTradeDate, newPositionRequest, saleRequest } from './requests';

const day = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
const position = { ticker: '7203.T', account: 'nisa', buyPrice: 3000, shares: 100 };
const sale = { positionId: 1, shares: 100, price: 3100 };

describe('isCalendarDate', () => {
  it('passes a real day only, as YYYY-MM-DD', () => {
    expect(isCalendarDate('2026-02-28')).toBe(true);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    for (const bad of ['2026-02-29', '2026-02-31', '2026-13-01', '2026-00-10', '2026-1-1', '2026-12-09T00:00', '', 'yesterday']) {
      expect(isCalendarDate(bad), bad).toBe(false);
    }
  });
});

describe('latestTradeDate', () => {
  it("is tomorrow in UTC, so today in Tokyo passes before UTC's midnight", () => {
    // 05:00 on the 27th in Tokyo is still the 26th in UTC
    expect(latestTradeDate(new Date('2026-12-26T20:00:00Z'))).toBe('2026-12-27');
  });
});

describe('trade dates in requests (CALCULATIONS §11)', () => {
  it('a buy or sale dated today or earlier passes; a date that has not come anywhere yet fails', () => {
    expect(newPositionRequest.safeParse({ ...position, boughtOn: day(0) }).success).toBe(true);
    expect(newPositionRequest.safeParse({ ...position, boughtOn: '2020-01-06' }).success).toBe(true);
    expect(newPositionRequest.safeParse({ ...position, boughtOn: day(3) }).success).toBe(false);
    expect(saleRequest.safeParse({ ...sale, soldOn: day(0) }).success).toBe(true);
    expect(saleRequest.safeParse({ ...sale, soldOn: day(3) }).success).toBe(false);
  });

  it('a day that is not on the calendar fails', () => {
    expect(newPositionRequest.safeParse({ ...position, boughtOn: '2026-02-31' }).success).toBe(false);
    expect(saleRequest.safeParse({ ...sale, soldOn: '2026-11-31' }).success).toBe(false);
  });
});
