import { describe, it, expect } from 'vitest';
import { mapCashFlow } from './financialHistoryService';

describe('mapCashFlow: free cash flow', () => {
  const row = (fields: Record<string, number>) => ({ date: new Date('2026-03-31'), ...fields });

  it('is operating cash flow plus (negative) capital expenditure', () => {
    expect(mapCashFlow(row({ operatingCashFlow: 616, capitalExpenditure: -284 }), '2026').freeCashFlow).toBe(332);
  });

  it("is unknown when capex is missing and Yahoo's figure is just operating cash flow (JAL)", () => {
    const p = mapCashFlow(row({ operatingCashFlow: 394_879, freeCashFlow: 394_879 }), '2026');
    expect(p.freeCashFlow).toBeNull();
    expect(p.operatingCashFlow).toBe(394_879);
  });

  it("keeps Yahoo's figure when it already differs from operating cash flow", () => {
    expect(mapCashFlow(row({ operatingCashFlow: 500, freeCashFlow: 300 }), '2026').freeCashFlow).toBe(300);
  });

  it('is unknown with neither capex nor a Yahoo figure', () => {
    expect(mapCashFlow(row({ operatingCashFlow: 500 }), '2026').freeCashFlow).toBeNull();
  });
});
