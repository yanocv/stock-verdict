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
