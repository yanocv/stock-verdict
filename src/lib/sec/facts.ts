import type { EdinetFigures, EdinetYear } from '@/lib/edinet/xbrlCsv';

/**
 * SEC EDGAR "company facts" (data.sec.gov/api/xbrl/companyfacts) → the same
 * figures we read from a Japanese annual report, so the corrections and the
 * five-year record work the same for US stocks (since 2026-12-10,
 * CALCULATIONS §2.4). US GAAP filers of 10-K reports only; foreign filers
 * (20-F, IFRS: most ADRs) have no `us-gaap` facts and get nothing.
 */

export interface SecFact {
  start?: string;
  end: string;
  val: number;
  form: string;
  filed: string;
  accn: string;
}

export interface CompanyFacts {
  cik: number;
  entityName?: string;
  facts: Record<string, Record<string, { units: Record<string, SecFact[]> }>>;
}

/** us-gaap tags tried in order (companies use different ones, and change over the years). */
export const SEC_TAGS = {
  revenue: ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
  netIncome: ['NetIncomeLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic'],
  // Owners' equity only; see equityAt for companies that report the total including minority interests
  equity: ['StockholdersEquity'],
  operatingCashFlow: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  eps: ['EarningsPerShareBasic'],
} as const;

type Field = keyof typeof SEC_TAGS;

const DAY = 86_400_000;
const ANNUAL_FORMS = new Set(['10-K', '10-K/A', '10-KT']);

/** Annual values of one tag by period end: full-year durations (330–400 days) or year-end instants, from 10-K reports; the latest filed wins (restatements). */
export function annualValues(facts: CompanyFacts, tag: string, unit: string, kind: 'duration' | 'instant'): Map<string, { val: number; filed: string; accn: string }> {
  const rows = facts.facts['us-gaap']?.[tag]?.units[unit] ?? [];
  const out = new Map<string, { val: number; filed: string; accn: string }>();
  for (const f of rows) {
    if (!ANNUAL_FORMS.has(f.form) || !Number.isFinite(f.val)) {
      continue;
    }
    if (kind === 'duration') {
      if (!f.start) {
        continue;
      }
      const days = (Date.parse(f.end) - Date.parse(f.start)) / DAY;
      if (days < 330 || days > 400) {
        continue;
      }
    } else if (f.start) {
      continue;
    }
    const prev = out.get(f.end);
    if (!prev || f.filed > prev.filed) {
      out.set(f.end, { val: f.val, filed: f.filed, accn: f.accn });
    }
  }
  return out;
}

/** First tag with a value for that year end (instants within 7 days of it). */
function valueFor(facts: CompanyFacts, field: Field, end: string, sources?: EdinetFigures['sources']): number | null {
  const unit = field === 'eps' ? 'USD/shares' : 'USD';
  const kind = field === 'equity' ? 'instant' : 'duration';
  for (const tag of SEC_TAGS[field]) {
    const values = annualValues(facts, tag, unit, kind);
    let hit = values.get(end);
    if (!hit && kind === 'instant') {
      for (const [d, v] of values) {
        if (Math.abs(Date.parse(d) - Date.parse(end)) <= 7 * DAY) {
          hit = v;
          break;
        }
      }
    }
    if (hit) {
      if (sources) {
        sources[field === 'eps' ? 'eps' : field] = `us-gaap:${tag}`;
      }
      return hit.val;
    }
  }
  return null;
}

/**
 * Equity attributable to owners at a year end: StockholdersEquity, else the
 * total including minority interests minus MinorityInterest (AT&T reports
 * only the total: $126.5bn − $16.0bn = $110.5bn, Yahoo's figure). With no
 * MinorityInterest figure, the total counts as owners' equity only when the
 * year's profit shows no minority share (ProfitLoss within 0.5% of
 * NetIncomeLoss: Visa). Otherwise null, never the total alone: that would
 * overstate equity.
 */
function equityAt(facts: CompanyFacts, end: string, sources?: EdinetFigures['sources']): number | null {
  const own = valueFor(facts, 'equity', end, sources);
  if (own != null) {
    return own;
  }
  const near = (tag: string) => {
    for (const [d, v] of annualValues(facts, tag, 'USD', 'instant')) {
      if (Math.abs(Date.parse(d) - Date.parse(end)) <= 7 * DAY) {
        return v.val;
      }
    }
    return null;
  };
  const total = near('StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest');
  let minority = near('MinorityInterest');
  if (total != null && minority == null) {
    const yearOf = (tag: string) => {
      for (const [d, v] of annualValues(facts, tag, 'USD', 'duration')) {
        if (Math.abs(Date.parse(d) - Date.parse(end)) <= 7 * DAY) {
          return v.val;
        }
      }
      return null;
    };
    const all = yearOf('ProfitLoss');
    const owners = yearOf('NetIncomeLoss');
    if (all != null && owners != null && Math.abs(all - owners) <= 0.005 * Math.abs(owners)) {
      minority = 0;
    }
  }
  if (total == null || minority == null) {
    return null;
  }
  if (sources) {
    sources.equity = 'us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest − MinorityInterest';
  }
  return total - minority;
}

/** Fiscal year ends with an annual net income, newest first. */
function yearEnds(facts: CompanyFacts): string[] {
  const ends = new Set<string>();
  for (const tag of SEC_TAGS.netIncome) {
    for (const end of annualValues(facts, tag, 'USD', 'duration').keys()) {
      ends.add(end);
    }
  }
  return [...ends].sort().reverse();
}

export interface SecFiling {
  /** Accession number of the latest 10-K */
  docId: string;
  periodEnd: string;
  figures: EdinetFigures;
}

/**
 * The latest fiscal year from the 10-K reports, with up to four years before
 * it (one fiscal year apart, ±20 days). ROE = net income ÷ average of the
 * year's opening and closing equity (closing alone when the opening is
 * missing); US filings report no ROE of their own. Null without a 10-K.
 */
export function secAnnualFigures(facts: CompanyFacts): SecFiling | null {
  const ends = yearEnds(facts);
  const latest = ends[0];
  if (!latest) {
    return null;
  }
  const sources: EdinetFigures['sources'] = {};
  const netIncome = valueFor(facts, 'netIncome', latest, sources);
  const docId = annualValues(facts, sources.netIncome?.slice(8) ?? SEC_TAGS.netIncome[0], 'USD', 'duration').get(latest)?.accn ?? '';

  // One fiscal year apart: skip a stray end date (a change of fiscal year leaves a gap; we stop there)
  const chosen: string[] = [latest];
  for (const end of ends.slice(1)) {
    const prev = chosen[chosen.length - 1]!;
    const gap = (Date.parse(prev) - Date.parse(end)) / DAY;
    if (gap >= 345 && gap <= 385) {
      chosen.push(end);
    } else if (gap > 385) {
      break;
    }
    if (chosen.length === 5) {
      break;
    }
  }
  const equityOn = (end: string) => equityAt(facts, end);
  const history: EdinetYear[] = chosen.map((end, i) => {
    const ni = valueFor(facts, 'netIncome', end);
    const closing = equityOn(end);
    const opening = equityOn(new Date(Date.parse(end) - 365 * DAY).toISOString().slice(0, 10));
    const base = closing != null && opening != null ? (closing + opening) / 2 : closing;
    return {
      yearsBack: i,
      periodEnd: end,
      revenue: valueFor(facts, 'revenue', end),
      netIncome: ni,
      equity: closing,
      operatingCashFlow: valueFor(facts, 'operatingCashFlow', end),
      roe: ni != null && base != null && base > 0 ? ni / base : null,
    };
  });

  const shares = facts.facts.dei?.EntityCommonStockSharesOutstanding?.units.shares ?? [];
  const latestShares = [...shares].filter((s) => ANNUAL_FORMS.has(s.form)).sort((a, b) => a.filed.localeCompare(b.filed)).at(-1);
  const capex = valueFor(facts, 'capex', latest, sources);

  return {
    docId,
    periodEnd: latest,
    figures: {
      standard: 'USGAAP',
      consolidated: true,
      currency: 'USD',
      revenue: valueFor(facts, 'revenue', latest, sources),
      netIncome,
      equity: equityAt(facts, latest, sources),
      operatingCashFlow: valueFor(facts, 'operatingCashFlow', latest, sources),
      capex: capex == null ? null : Math.abs(capex),
      // Cover-page count as of the filing date (after the year end)
      sharesOutstanding: latestShares?.val ?? null,
      eps: valueFor(facts, 'eps', latest, sources),
      sources,
      history,
    },
  };
}
