/**
 * EDINET's XBRL → CSV files (document API type=5, folder XBRL_TO_CSV) and the
 * figures we take from an annual securities report (有価証券報告書).
 * CALCULATIONS §2.3.
 */

export interface XbrlFact {
  /** e.g. "jpcrp_cor:NetSalesSummaryOfBusinessResults" */
  element: string;
  /** e.g. "CurrentYearDuration", "CurrentYearInstant_NonConsolidatedMember" */
  context: string;
  /** e.g. "JPY", "shares", "pure" */
  unit: string;
  value: string;
}

/** UTF-16LE with a BOM (what EDINET sends) or UTF-8. */
function decode(buf: Buffer): string {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return buf.subarray(2).toString('utf16le');
  }
  const text = buf.toString('utf8');
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Tab-separated, fields in double quotes ("" inside a field is a quote; text blocks may span lines). */
function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === '\t') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Columns found by header name: 要素ID, コンテキストID, ユニットID, 値. */
export function parseXbrlCsv(buf: Buffer): XbrlFact[] {
  const rows = parseRows(decode(buf));
  const header = rows[0] ?? [];
  const col = (name: string) => header.indexOf(name);
  const [iElement, iContext, iUnit, iValue] = [col('要素ID'), col('コンテキストID'), col('ユニットID'), col('値')];
  if (iElement < 0 || iContext < 0 || iValue < 0) {
    throw new Error('not an EDINET XBRL CSV (missing 要素ID / コンテキストID / 値 columns)');
  }
  return rows.slice(1).filter((r) => r.length > iValue).map((r) => ({
    element: r[iElement] ?? '',
    context: r[iContext] ?? '',
    unit: (iUnit >= 0 ? r[iUnit] : '') ?? '',
    value: r[iValue] ?? '',
  }));
}

export type AccountingStandard = 'JGAAP' | 'IFRS' | 'USGAAP';

export interface EdinetFigures {
  standard: AccountingStandard;
  /** True when the figures are the group's (連結); false when only the parent's are reported */
  consolidated: boolean;
  /** In yen unless `currency` says otherwise */
  currency: string;
  revenue: number | null;
  /** Profit attributable to owners of the parent */
  netIncome: number | null;
  /** Equity attributable to owners of the parent */
  equity: number | null;
  operatingCashFlow: number | null;
  /** Purchase of property, plant and equipment plus intangible assets (positive), the same scope as Yahoo's capital expenditure */
  capex: number | null;
  /** Issued shares minus treasury shares at the fiscal year end */
  sharesOutstanding: number | null;
  eps: number | null;
  /** Which element gave each figure, for checking */
  sources: Partial<Record<keyof Omit<EdinetFigures, 'standard' | 'consolidated' | 'currency' | 'sources' | 'history'>, string>>;
  /**
   * The 5-year table of the report (経営指標等): this year (yearsBack 0) and
   * the four before, newest first. Absent in figures saved before 2026-12-10.
   * CALCULATIONS §2.3.2.
   */
  history?: EdinetYear[];
}

/** One year of the report's 5-year table. Per-share figures are not adjusted for later splits, so none are kept. */
export interface EdinetYear {
  /** 0 = the report's fiscal year, 1 = the year before, … 4 */
  yearsBack: number;
  /** The year's own end date when the source gives it (SEC); otherwise the report's year end moved back by whole years */
  periodEnd?: string;
  revenue: number | null;
  netIncome: number | null;
  equity: number | null;
  operatingCashFlow: number | null;
  /** Return on equity as the company reports it (decimal, e.g. 0.10) */
  roe: number | null;
}

type Field = keyof EdinetFigures['sources'];
const C = 'jpcrp_cor:';
const S = 'SummaryOfBusinessResults';

/**
 * Element IDs tried in order, per standard (経営指標等 summary first, statements
 * second). "*:Name" matches the name under any prefix: companies file some
 * figures under their own prefix (Toyota's revenue is
 * `jpcrp030000-asr_E02144-000:OperatingRevenuesIFRSKeyFinancialData`).
 */
const CANDIDATES: Record<AccountingStandard, Partial<Record<Field, string[]>>> = {
  JGAAP: {
    revenue: [`${C}NetSales${S}`, `${C}Revenue${S}`, `${C}OperatingRevenue1${S}`, `${C}OperatingRevenue2${S}`, `${C}OrdinaryIncome${S}`, 'jppfs_cor:NetSales', 'jppfs_cor:OperatingRevenue1'],
    netIncome: [`${C}ProfitLossAttributableToOwnersOfParent${S}`, `${C}NetIncomeLoss${S}`, 'jppfs_cor:ProfitLossAttributableToOwnersOfParent'],
    operatingCashFlow: [`${C}NetCashProvidedByUsedInOperatingActivities${S}`, `${C}CashFlowsFromUsedInOperatingActivities${S}`, 'jppfs_cor:NetCashProvidedByUsedInOperatingActivities'],
    // Fixed assets in one line (railways, builders, utilities), or PPE alone (intangibles added below)
    capex: ['jppfs_cor:PurchaseOfNoncurrentAssetsInvCF', 'jppfs_cor:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsInvCF', 'jppfs_cor:PurchaseOfPropertyPlantAndEquipmentInvCF'],
    eps: [`${C}BasicEarningsLossPerShare${S}`],
  },
  IFRS: {
    // Statement revenue first: some summaries show net revenue (Credit Saison 純収益 ¥472.8bn vs total revenue ¥546.3bn, the figure Yahoo reports)
    revenue: ['jpigp_cor:RevenueIFRS', 'jpigp_cor:Revenue2IFRS', 'jpigp_cor:NetSalesIFRS', `${C}RevenueIFRS${S}`, `${C}NetSalesIFRS${S}`, '*:OperatingRevenuesIFRSKeyFinancialData', '*:TotalNetRevenuesIFRS', '*:SalesRevenuesIFRS'],
    netIncome: [`${C}ProfitLossAttributableToOwnersOfParentIFRS${S}`, 'jpigp_cor:ProfitLossAttributableToOwnersOfParentIFRS'],
    equity: [`${C}EquityAttributableToOwnersOfParentIFRS${S}`, 'jpigp_cor:EquityAttributableToOwnersOfParentIFRS'],
    operatingCashFlow: [`${C}CashFlowsFromUsedInOperatingActivitiesIFRS${S}`, 'jpigp_cor:NetCashProvidedByUsedInOperatingActivitiesIFRS'],
    // Fallback: one line for PPE and intangibles together (Credit Saison)
    capex: ['jpigp_cor:PurchaseOfPropertyPlantAndEquipmentInvCFIFRS', 'jpigp_cor:PurchaseOfPropertyPlantAndEquipmentAndIntangibleAssetsInvCFIFRS'],
    eps: [`${C}BasicEarningsLossPerShareIFRS${S}`],
  },
  USGAAP: {
    revenue: [`${C}RevenuesUSGAAP${S}`, `${C}NetSalesUSGAAP${S}`],
    netIncome: [`${C}NetIncomeLossAttributableToOwnersOfParentUSGAAP${S}`],
    equity: [`${C}EquityAttributableToOwnersOfParentUSGAAP${S}`],
    operatingCashFlow: [`${C}CashFlowsFromUsedInOperatingActivitiesUSGAAP${S}`],
    eps: [`${C}BasicEarningsLossPerShareUSGAAP${S}`],
  },
};

/** The company's own ROE in the 5-year table, per standard. */
const ROE: Record<AccountingStandard, string[]> = {
  JGAAP: [`${C}RateOfReturnOnEquity${S}`],
  IFRS: [`${C}RateOfReturnOnEquityIFRS${S}`],
  USGAAP: [`${C}RateOfReturnOnEquityUSGAAP${S}`],
};

/** "1,234" / "△1,234" / "-1234" → number; "－" or empty → null. */
export function toNumber(value: string): number | null {
  const v = value.trim().replace(/,/g, '').replace(/^[△▲]/, '-');
  if (v === '' || !/^-?\d+(\.\d+)?$/.test(v)) {
    return null;
  }
  return Number(v);
}

function standardOf(facts: XbrlFact[]): AccountingStandard {
  if (facts.some((f) => f.element.includes('IFRS') && f.element.endsWith(S))) {
    return 'IFRS';
  }
  if (facts.some((f) => f.element.includes('USGAAP') && f.element.endsWith(S))) {
    return 'USGAAP';
  }
  return 'JGAAP';
}

/**
 * The fiscal year's figures from an annual report. Group (連結) figures when
 * the company reports them, otherwise the parent's (個別). Context
 * "CurrentYearDuration" for flows, "CurrentYearInstant" for balances.
 */
export function extractFigures(facts: XbrlFact[]): EdinetFigures {
  const standard = standardOf(facts);
  const consolidated = facts.some((f) => f.context === 'CurrentYearDuration' && f.element.endsWith(S));
  const suffix = consolidated ? '' : '_NonConsolidatedMember';
  const byKey = new Map<string, XbrlFact>();
  const byLocalName = new Map<string, XbrlFact>();
  for (const f of facts) {
    byKey.set(`${f.element}|${f.context}`, f);
    const local = `${f.element.slice(f.element.indexOf(':') + 1)}|${f.context}`;
    if (!byLocalName.has(local)) {
      byLocalName.set(local, f);
    }
  }
  const sources: EdinetFigures['sources'] = {};
  let currency = 'JPY';

  const pick = (field: Field, elements: string[], context: string): number | null => {
    for (const element of elements) {
      const fact = element.startsWith('*:') ? byLocalName.get(`${element.slice(2)}|${context}`) : byKey.get(`${element}|${context}`);
      const n = fact ? toNumber(fact.value) : null;
      if (fact && n != null) {
        sources[field] = element;
        if (fact.unit && fact.unit !== 'pure' && fact.unit !== 'shares' && !fact.unit.includes('PerShare') && field !== 'eps') {
          currency = fact.unit;
        }
        return n;
      }
    }
    return null;
  };
  const list = (field: Field) => CANDIDATES[standard][field] ?? [];
  const duration = `CurrentYearDuration${suffix}`;
  const instant = `CurrentYearInstant${suffix}`;

  const revenue = pick('revenue', list('revenue'), duration);
  const netIncome = pick('netIncome', list('netIncome'), duration);
  const operatingCashFlow = pick('operatingCashFlow', list('operatingCashFlow'), duration);
  let capexRaw = pick('capex', list('capex'), duration);
  // PPE alone: add the separate purchase of intangible assets (software), as Yahoo does
  const ppeOnly = sources.capex === 'jppfs_cor:PurchaseOfPropertyPlantAndEquipmentInvCF' || sources.capex === 'jpigp_cor:PurchaseOfPropertyPlantAndEquipmentInvCFIFRS';
  if (capexRaw != null && ppeOnly) {
    const intangible = toNumber(
      byKey.get(`jppfs_cor:PurchaseOfIntangibleAssetsInvCF|${duration}`)?.value ??
        byKey.get(`jpigp_cor:PurchaseOfIntangibleAssetsInvCFIFRS|${duration}`)?.value ??
        ''
    );
    if (intangible != null) {
      capexRaw = -(Math.abs(capexRaw) + Math.abs(intangible));
      sources.capex = `${sources.capex} + intangibles`;
    }
  }
  const eps = pick('eps', list('eps'), duration);

  let equity = pick('equity', list('equity'), instant);
  if (equity == null && standard === 'JGAAP') {
    // Net assets minus non-controlling interests and share options = equity attributable to owners
    const netAssets = pick('equity', [`${C}NetAssets${S}`, 'jppfs_cor:NetAssets'], instant);
    if (netAssets != null) {
      const nci = toNumber(byKey.get(`jppfs_cor:NonControllingInterests|${instant}`)?.value ?? '') ?? 0;
      const options = toNumber(byKey.get(`jppfs_cor:SubscriptionRightsToShares|${instant}`)?.value ?? '') ?? 0;
      equity = netAssets - nci - options;
    }
  }

  // Shares are the parent company's, reported in the non-consolidated context or as of the filing date
  const issued =
    pick('sharesOutstanding', [`${C}TotalNumberOfIssuedShares${S}`], 'CurrentYearInstant_NonConsolidatedMember') ??
    pick('sharesOutstanding', [`${C}TotalNumberOfIssuedShares${S}`], 'CurrentYearInstant');
  const treasury = toNumber(
    byKey.get(`${C}TotalNumberOfSharesHeldTreasurySharesEtc|CurrentYearInstant`)?.value ??
      byKey.get(`${C}TotalNumberOfSharesHeldTreasurySharesEtc|FilingDateInstant`)?.value ??
      ''
  );
  const sharesOutstanding = issued == null ? null : issued - (treasury ?? 0);

  // The 5-year table: the same element names with Prior1…Prior4 contexts
  // (statements only carry this year and the one before, so the summary
  // elements give the older years). No side effects on `sources`.
  const valueIn = (elements: string[], context: string): number | null => {
    for (const element of elements) {
      const fact = element.startsWith('*:') ? byLocalName.get(`${element.slice(2)}|${context}`) : byKey.get(`${element}|${context}`);
      const n = fact ? toNumber(fact.value) : null;
      if (n != null) {
        return n;
      }
    }
    return null;
  };
  const history: EdinetYear[] = [];
  for (let back = 0; back <= 4; back++) {
    const label = back === 0 ? 'CurrentYear' : `Prior${back}Year`;
    const d = `${label}Duration${suffix}`;
    const i = `${label}Instant${suffix}`;
    let yearEquity = valueIn(list('equity'), i);
    if (yearEquity == null && standard === 'JGAAP') {
      // Net assets in the table; non-controlling interests are only in this year's and last year's statements
      const netAssets = valueIn([`${C}NetAssets${S}`, 'jppfs_cor:NetAssets'], i);
      const nci = toNumber(byKey.get(`jppfs_cor:NonControllingInterests|${i}`)?.value ?? '') ?? 0;
      const options = toNumber(byKey.get(`jppfs_cor:SubscriptionRightsToShares|${i}`)?.value ?? '') ?? 0;
      yearEquity = netAssets == null ? null : netAssets - nci - options;
    }
    const year: EdinetYear = {
      yearsBack: back,
      revenue: valueIn(list('revenue'), d),
      netIncome: valueIn(list('netIncome'), d),
      equity: yearEquity,
      operatingCashFlow: valueIn(list('operatingCashFlow'), d),
      roe: valueIn(ROE[standard], d),
    };
    if (year.revenue != null || year.netIncome != null || year.equity != null) {
      history.push(year);
    }
  }

  return {
    standard,
    consolidated,
    currency,
    revenue,
    netIncome,
    equity,
    operatingCashFlow,
    capex: capexRaw == null ? null : Math.abs(capexRaw),
    sharesOutstanding,
    eps,
    sources,
    history,
  };
}

/** The main report's CSV in a type=5 download (not the auditors' reports). */
export function mainReportCsv(files: Map<string, Buffer>): Buffer | null {
  for (const [name, data] of files) {
    const base = name.split('/').pop() ?? '';
    if (name.includes('XBRL_TO_CSV') && base.startsWith('jpcrp') && base.endsWith('.csv')) {
      return data;
    }
  }
  return null;
}
