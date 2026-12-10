import { describe, it, expect } from 'vitest';
import { readZip } from './zip';
import { parseXbrlCsv, extractFigures, mainReportCsv, toNumber } from './xbrlCsv';
import { makeZip, makeXbrlCsv } from './testFiles';

const C = 'jpcrp_cor:';
const S = 'SummaryOfBusinessResults';

describe('readZip', () => {
  it('reads deflated entries and skips folders', () => {
    const files = readZip(makeZip({ 'XBRL_TO_CSV/': '', 'XBRL_TO_CSV/a.csv': 'hello', 'b.txt': 'x'.repeat(5000) }));
    expect([...files.keys()]).toEqual(['XBRL_TO_CSV/a.csv', 'b.txt']);
    expect(files.get('XBRL_TO_CSV/a.csv')?.toString()).toBe('hello');
    expect(files.get('b.txt')?.length).toBe(5000);
  });
  it('rejects a file that is not a ZIP', () => {
    expect(() => readZip(Buffer.from('{"metadata":{"status":"404"}}'))).toThrow('not a ZIP');
  });
});

describe('parseXbrlCsv', () => {
  it('reads UTF-16LE, quotes, and text spanning lines', () => {
    const facts = parseXbrlCsv(makeXbrlCsv([
      [`${C}NetSales${S}`, 'CurrentYearDuration', 'JPY', '45,095,325,000,000'],
      [`${C}BusinessPolicyTextBlock`, 'FilingDateInstant', '', 'line one\r\nline "two"'],
    ]));
    expect(facts).toHaveLength(2);
    expect(facts[0]).toEqual({ element: `${C}NetSales${S}`, context: 'CurrentYearDuration', unit: 'JPY', value: '45,095,325,000,000' });
    expect(facts[1]?.value).toBe('line one\r\nline "two"');
  });
  it('refuses a CSV without the EDINET columns', () => {
    expect(() => parseXbrlCsv(Buffer.from('a\tb\n1\t2'))).toThrow('not an EDINET');
  });
});

describe('toNumber', () => {
  it('handles commas, the △ minus sign and nil', () => {
    expect(toNumber('1,234')).toBe(1234);
    expect(toNumber('△1,234')).toBe(-1234);
    expect(toNumber('-5.5')).toBe(-5.5);
    expect(toNumber('－')).toBeNull();
    expect(toNumber('')).toBeNull();
  });
});

describe('extractFigures', () => {
  it('J-GAAP group figures; equity = net assets − non-controlling interests − share options', () => {
    const f = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}NetSales${S}`, 'CurrentYearDuration', 'JPY', '1000'],
      [`${C}NetSales${S}`, 'Prior1YearDuration', 'JPY', '900'],
      [`${C}NetSales${S}`, 'CurrentYearDuration_NonConsolidatedMember', 'JPY', '400'],
      [`${C}ProfitLossAttributableToOwnersOfParent${S}`, 'CurrentYearDuration', 'JPY', '80'],
      [`${C}NetAssets${S}`, 'CurrentYearInstant', 'JPY', '600'],
      ['jppfs_cor:NonControllingInterests', 'CurrentYearInstant', 'JPY', '50'],
      ['jppfs_cor:SubscriptionRightsToShares', 'CurrentYearInstant', 'JPY', '10'],
      [`${C}NetCashProvidedByUsedInOperatingActivities${S}`, 'CurrentYearDuration', 'JPY', '120'],
      ['jppfs_cor:PurchaseOfPropertyPlantAndEquipmentInvCF', 'CurrentYearDuration', 'JPY', '△60'],
      ['jppfs_cor:PurchaseOfIntangibleAssetsInvCF', 'CurrentYearDuration', 'JPY', '△10'],
      [`${C}TotalNumberOfIssuedShares${S}`, 'CurrentYearInstant_NonConsolidatedMember', 'shares', '1,000,000'],
      [`${C}TotalNumberOfSharesHeldTreasurySharesEtc`, 'CurrentYearInstant', 'shares', '40,000'],
      [`${C}BasicEarningsLossPerShare${S}`, 'CurrentYearDuration', 'JPY', '83.33'],
    ])));
    expect(f).toMatchObject({
      standard: 'JGAAP', consolidated: true, currency: 'JPY',
      revenue: 1000, netIncome: 80, equity: 540, operatingCashFlow: 120, capex: 70, sharesOutstanding: 960_000, eps: 83.33,
    });
    expect(f.sources.revenue).toBe(`${C}NetSales${S}`);
    expect(f.sources.capex).toBe('jppfs_cor:PurchaseOfPropertyPlantAndEquipmentInvCF + intangibles');
    // Railways: fixed assets in one line
    expect(extractFigures(parseXbrlCsv(makeXbrlCsv([[`${C}NetSales${S}`, 'CurrentYearDuration', 'JPY', '1'], ['jppfs_cor:PurchaseOfNoncurrentAssetsInvCF', 'CurrentYearDuration', 'JPY', '△500']]))).capex).toBe(500);
  });

  it('IFRS figures from the IFRS summary elements', () => {
    const f = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}RevenueIFRS${S}`, 'CurrentYearDuration', 'JPY', '5000'],
      [`${C}ProfitLossAttributableToOwnersOfParentIFRS${S}`, 'CurrentYearDuration', 'JPY', '300'],
      [`${C}EquityAttributableToOwnersOfParentIFRS${S}`, 'CurrentYearInstant', 'JPY', '2500'],
    ])));
    expect(f).toMatchObject({ standard: 'IFRS', revenue: 5000, netIncome: 300, equity: 2500, operatingCashFlow: null, capex: null });
  });

  it('IFRS: statement revenue before the summary; company-specific prefixes; combined capex line', () => {
    const saison = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}RevenueIFRS${S}`, 'CurrentYearDuration', 'JPY', '472770000000'],
      ['jpigp_cor:Revenue2IFRS', 'CurrentYearDuration', 'JPY', '546271000000'],
      ['jpigp_cor:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsInvCFIFRS', 'CurrentYearDuration', 'JPY', '-18129000000'],
    ])));
    expect(saison).toMatchObject({ revenue: 546_271_000_000, capex: 18_129_000_000 });
    const toyota = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}ProfitLossAttributableToOwnersOfParentIFRS${S}`, 'CurrentYearDuration', 'JPY', '1'],
      ['jpcrp030000-asr_E02144-000:OperatingRevenuesIFRSKeyFinancialData', 'CurrentYearDuration', 'JPY', '50684952000000'],
    ])));
    expect(toyota.revenue).toBe(50_684_952_000_000);
    expect(toyota.sources.revenue).toBe('*:OperatingRevenuesIFRSKeyFinancialData');
  });

  it("only the parent's figures: falls back to the non-consolidated context", () => {
    const f = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}NetSales${S}`, 'CurrentYearDuration_NonConsolidatedMember', 'JPY', '400'],
      [`${C}NetIncomeLoss${S}`, 'CurrentYearDuration_NonConsolidatedMember', 'JPY', '20'],
    ])));
    expect(f).toMatchObject({ consolidated: false, revenue: 400, netIncome: 20 });
  });
});

describe('mainReportCsv', () => {
  it("picks the securities report's CSV, not the auditors'", () => {
    const files = new Map([
      ['XBRL_TO_CSV/jpaud-aar-cn-001_E02144-000_2025-03-31_01_2025-06-18.csv', Buffer.from('audit')],
      ['XBRL_TO_CSV/jpcrp030000-asr-001_E02144-000_2025-03-31_01_2025-06-18.csv', Buffer.from('main')],
    ]);
    expect(mainReportCsv(files)?.toString()).toBe('main');
    expect(mainReportCsv(new Map())).toBeNull();
  });
});

describe('extractFigures: the 5-year table', () => {
  it('reads this year and the four before (Haseko, J-GAAP), newest first', () => {
    const rows: [string, string, string, string][] = [];
    const ni = [54839, 34450, 56038, 59326, 54490];
    const roe = ['0.100', '0.066', '0.116', '0.136', '0.134'];
    ni.forEach((v, back) => {
      const label = back === 0 ? 'CurrentYear' : `Prior${back}Year`;
      rows.push([`${C}ProfitLossAttributableToOwnersOfParent${S}`, `${label}Duration`, 'JPY', `${v}000000`]);
      rows.push([`${C}RateOfReturnOnEquity${S}`, `${label}Duration`, 'pure', roe[back]!]);
      rows.push([`${C}NetAssets${S}`, `${label}Instant`, 'JPY', '500000000000']);
      rows.push([`${C}NetCashProvidedByUsedInOperatingActivities${S}`, `${label}Duration`, 'JPY', back === 3 ? '△51,909,000,000' : '10000000000']);
    });
    // Non-controlling interests only in the statements (this year)
    rows.push(['jppfs_cor:NonControllingInterests', 'CurrentYearInstant', 'JPY', '1000000000']);
    const f = extractFigures(parseXbrlCsv(makeXbrlCsv(rows)));
    expect(f.history?.map((y) => [y.yearsBack, y.netIncome, y.roe])).toEqual([
      [0, 54_839_000_000, 0.1], [1, 34_450_000_000, 0.066], [2, 56_038_000_000, 0.116], [3, 59_326_000_000, 0.136], [4, 54_490_000_000, 0.134],
    ]);
    expect(f.history?.[3]?.operatingCashFlow).toBe(-51_909_000_000);
    expect(f.history?.[0]?.equity).toBe(499_000_000_000);
    expect(f.history?.[4]?.equity).toBe(500_000_000_000);
  });

  it('IFRS uses the IFRS names; a parent-only filing reads the non-consolidated contexts', () => {
    const ifrs = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}ProfitLossAttributableToOwnersOfParentIFRS${S}`, 'CurrentYearDuration', 'JPY', '100'],
      [`${C}ProfitLossAttributableToOwnersOfParentIFRS${S}`, 'Prior4YearDuration', 'JPY', '△20'],
      [`${C}RateOfReturnOnEquityIFRS${S}`, 'Prior4YearDuration', 'pure', '-0.02'],
    ])));
    expect(ifrs.history?.map((y) => [y.yearsBack, y.netIncome, y.roe])).toEqual([[0, 100, null], [4, -20, -0.02]]);
    const parent = extractFigures(parseXbrlCsv(makeXbrlCsv([
      [`${C}NetIncomeLoss${S}`, 'CurrentYearDuration_NonConsolidatedMember', 'JPY', '-407'],
      [`${C}NetIncomeLoss${S}`, 'Prior1YearDuration_NonConsolidatedMember', 'JPY', '5'],
    ])));
    expect(parent.consolidated).toBe(false);
    expect(parent.history?.map((y) => y.netIncome)).toEqual([-407, 5]);
  });
});
