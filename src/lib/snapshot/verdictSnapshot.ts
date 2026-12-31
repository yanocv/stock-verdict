import type { StockAnalysis, StockInputs } from '@/lib/analysis/analyzeStock';
import type { FinancialHistory, FinancialPeriod, Verdict, VerdictRecommendation } from '@/types';
import type { DatedValue } from '@/types/macro';
import { yearEndShares, type HandCheckedCompany } from '@/lib/formulas/handChecked.fixtures';
import { DEFAULT_ENGINE_PARAMS } from '@/lib/scoring/params';
import { COVERAGE_LIMITS, coverageOf, type FieldCoverage, type KeyField } from '@/lib/screener/fieldCoverage';

/**
 * Verdict snapshot (ENGINE_SPEC §10.3 step 5t, CALCULATIONS §10). One row
 * per stock with the verdict and the inputs that drive it, so two scans can
 * be compared and every change explained. Run before and after a rule
 * change: `npm run snapshot`.
 */
export interface SnapshotRow {
  ticker: string;
  name: string;
  industry: string | null;
  recommendation: VerdictRecommendation | null;
  score: number | null;
  quality: number | null;
  confidence: number | null;
  price: number | null;
  fairValue: number | null;
  bear: number | null;
  bull: number | null;
  /** (fair value − price) ÷ price, percent, rounded */
  upside: number | null;
  rewardToRisk: number | null;
  method: string | null;
  cashFlowBasis: string | null;
  /** Dividend used and Yahoo's rate vs the paid figure (CALCULATIONS §2) */
  dividendPerShare?: number | null;
  dividendStatus?: string | null;
  /** Growth investment not charged (owner earnings, CALCULATIONS §5.2) */
  ownerEarnings?: boolean;
  /** FCF ÷ net income over the last years, and the analysts behind the estimate (since 2026-12-09) */
  cashConversion?: number | null;
  analysts?: number | null;
  growthRate: number | null;
  wacc: number | null;
  eps: number | null;
  epsBasis: string | null;
  /** Cyclical companies: 'average' or 'trailing' (CALCULATIONS §5.1a) */
  cyclical: string | null;
  roe: number | null;
  pbRatio: number | null;
  missingData: string[];
  /** Ratios where our figure and Yahoo's disagree (CALCULATIONS §2.1) */
  dataDisagree: string[];
  /** Data warnings (CALCULATIONS §6.4a); any of them blocks a BUY */
  dataWarnings?: string[];
  /** Our figure and Yahoo's for each disagreeing ratio */
  disagreeValues?: Record<string, { ours: number | null; yahoo: number | null }>;
  /** Which key raw inputs Yahoo sent for this stock (step 5aa; older snapshots lack it) */
  fields?: Partial<Record<KeyField, boolean>>;
  /** The fetch or analysis failed; every other field is null */
  error: string | null;
}

export interface Snapshot {
  takenAt: string;
  rows: SnapshotRow[];
  /** What the run could read besides Yahoo; missing in snapshots before 2026-12-25 */
  sources?: SnapshotSources;
}

/** Whether the run reached the database, and for how many stocks a saved annual report fed the verdict */
export interface SnapshotSources {
  database: boolean;
  /** Stocks with a five-year record from a saved annual report (EDINET or SEC) */
  filings: number;
  /**
   * The 10-year JGB yield (%) the run's Japanese DCFs used, and its day; null:
   * neither the Ministry's file nor a saved day, so the fixed `dcf.riskFreeRateJp`.
   * Missing in snapshots before 2026-12-31
   */
  jgbTenYear?: DatedValue | null;
}

const jgbText = (v: DatedValue | null): string =>
  v ? `${v.value}% (${v.date})` : `the fixed ${Number((DEFAULT_ENGINE_PARAMS.dcf.riskFreeRateJp * 100).toFixed(2))}%`;

/**
 * One line for the top of every report (CALCULATIONS §10): without the
 * database the saved filings are skipped and verdicts differ from the stock
 * page's, so a run without it says so in bold. Also warns when the base was
 * taken with a different database state, since the comparison then mixes the two.
 */
export function formatSources(after: SnapshotSources | undefined, before?: SnapshotSources | undefined): string {
  if (!after) {return '';}
  const lines = [
    after.database
      ? `Database: connected; a saved annual report fed the verdict for ${after.filings} stocks.`
      : '**Database: not connected.** Saved annual reports, the SEC cache and saved research were skipped, so verdicts and fair values differ from the stock page\'s. Set `DATABASE_URL` and start Postgres (`npm run db:up`).',
  ];
  if (before && before.database !== after.database) {
    lines.push(
      `**The base snapshot was taken ${before.database ? 'with' : 'without'} the database**, this one ${after.database ? 'with' : 'without'}: many of the changes below come from that, not from a rule or the data.`
    );
  }
  // The yield sets every Japanese cost of equity (CALCULATIONS §5): a different one moves fair values on its own
  if (after.jgbTenYear !== undefined) {
    lines.push(after.jgbTenYear ? `JGB 10-year yield: ${jgbText(after.jgbTenYear)}.` : `**JGB 10-year yield: not read**; the DCF used ${jgbText(null)}.`);
    if (before?.jgbTenYear !== undefined && (before.jgbTenYear?.value ?? null) !== (after.jgbTenYear?.value ?? null)) {
      lines.push(`**The base snapshot used a JGB yield of ${jgbText(before.jgbTenYear)}**, this one ${jgbText(after.jgbTenYear)}: Japanese fair values move with it, so some changes below come from the yield.`);
    }
  }
  return `${lines.join('\n\n')}\n\n`;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function toSnapshotRow(ticker: string, a: StockAnalysis): SnapshotRow {
  // The price the verdict was judged on (last close, CALCULATIONS §1.1)
  const price = num(a.decisionPrice.price);
  const fairValue = num(a.verdict.fairValue);
  return {
    ticker,
    name: a.overview.name ?? ticker,
    industry: a.overview.industry ?? null,
    recommendation: a.verdict.recommendation,
    score: num(a.verdict.scores.overall),
    quality: num(a.verdict.quality),
    confidence: num(a.verdict.confidence),
    price,
    fairValue,
    bear: num(a.fairValueEstimate?.bear),
    bull: num(a.fairValueEstimate?.bull),
    upside: fairValue !== null && price !== null && price > 0 ? Math.round(((fairValue - price) / price) * 100) : null,
    rewardToRisk: num(a.verdict.rewardToRisk),
    method: a.fairValueEstimate?.method ?? null,
    cashFlowBasis: a.dcfAnalysis?.cashFlowBasis ?? null,
    ownerEarnings: Boolean(a.dcfAnalysis?.ownerEarnings),
    cashConversion: num(a.dcfAnalysis?.cashConversion),
    analysts: num(a.financials.forwardEpsAnalysts),
    dividendPerShare: num(a.financials.dividendPerShare),
    dividendStatus: a.financials.dividendStatus ?? null,
    growthRate: num(a.dcfAnalysis?.growthRate),
    wacc: num(a.dcfAnalysis?.wacc),
    eps: num(a.financials.eps),
    epsBasis: a.financials.epsBasis ?? null,
    cyclical: a.dcfAnalysis?.cyclical?.basis ?? null,
    roe: num(a.financials.roe),
    pbRatio: num(a.financials.pbRatio),
    missingData: [...a.verdict.missingData],
    dataDisagree: (a.dataChecks ?? []).filter((c) => c.disagree).map((c) => c.key),
    dataWarnings: (a.verdict.dataWarnings ?? []).map((w) => w.code),
    disagreeValues: Object.fromEntries(
      (a.dataChecks ?? []).filter((c) => c.disagree).map((c) => [c.key, { ours: num(c.ours), yahoo: num(c.yahoo) }])
    ),
    error: null,
  };
}

export function errorRow(ticker: string, name: string, error: unknown): SnapshotRow {
  return {
    ticker, name, industry: null, recommendation: null, score: null, quality: null, confidence: null,
    price: null, fairValue: null, bear: null, bull: null, upside: null, rewardToRisk: null, method: null,
    cashFlowBasis: null, growthRate: null, wacc: null, eps: null, epsBasis: null, cyclical: null, roe: null,
    pbRatio: null, missingData: [], dataDisagree: [],
    error: error instanceof Error ? error.message : String(error),
  };
}

/** Inputs listed when a stock changed, so the reason is visible. */
const DRIVERS = [
  'method', 'cashFlowBasis', 'ownerEarnings', 'cashConversion', 'analysts', 'growthRate', 'wacc', 'eps', 'epsBasis', 'cyclical', 'roe', 'pbRatio', 'score', 'quality', 'rewardToRisk',
] as const satisfies readonly (keyof SnapshotRow)[];

export interface DriverChange {
  key: (typeof DRIVERS)[number] | 'dataDisagree' | 'dataWarnings' | 'missingData';
  before: unknown;
  after: unknown;
}

export interface StockChange {
  ticker: string;
  name: string;
  /** What made it worth listing */
  kinds: ('verdict' | 'fairValue' | 'error' | 'added' | 'removed')[];
  before: SnapshotRow | null;
  after: SnapshotRow | null;
  /** Fair value change, percent (null when either side has none) */
  fairValueChange: number | null;
  drivers: DriverChange[];
}

export interface SnapshotComparison {
  counts: { before: Record<VerdictRecommendation, number>; after: Record<VerdictRecommendation, number> };
  changes: StockChange[];
}

/** Fair value moves above this (relative) are listed: 10% */
export const FAIR_VALUE_TOLERANCE = 0.1;

function countVerdicts(rows: SnapshotRow[]): Record<VerdictRecommendation, number> {
  const counts: Record<VerdictRecommendation, number> = { BUY: 0, WAIT: 0, AVOID: 0 };
  for (const r of rows) {
    if (r.recommendation) {counts[r.recommendation] += 1;}
  }
  return counts;
}

function driverMoved(key: (typeof DRIVERS)[number], a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    const scale = Math.max(Math.abs(a), Math.abs(b));
    // Scores and ratios: ignore rounding-level noise
    return scale > 0 && Math.abs(a - b) / scale > (key === 'score' || key === 'quality' ? 0.02 : 0.01);
  }
  return a !== b;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

/**
 * Lists every stock whose verdict changed, whose fair value moved more than
 * `FAIR_VALUE_TOLERANCE` (or appeared / disappeared), whose analysis started
 * or stopped failing, or that was added / removed; with the inputs that moved.
 * Price moves alone are not listed (prices change daily).
 */
export function compareSnapshots(before: Snapshot, after: Snapshot, tolerance = FAIR_VALUE_TOLERANCE): SnapshotComparison {
  const prev = new Map(before.rows.map((r) => [r.ticker, r]));
  const next = new Map(after.rows.map((r) => [r.ticker, r]));
  const tickers = [...new Set([...prev.keys(), ...next.keys()])];
  const changes: StockChange[] = [];

  for (const ticker of tickers) {
    const b = prev.get(ticker) ?? null;
    const a = next.get(ticker) ?? null;
    const kinds: StockChange['kinds'] = [];
    let fairValueChange: number | null = null;

    if (!b) {kinds.push('added');}
    else if (!a) {kinds.push('removed');}
    else {
      if (Boolean(b.error) !== Boolean(a.error)) {kinds.push('error');}
      if (!b.error && !a.error) {
        if (b.recommendation !== a.recommendation) {kinds.push('verdict');}
        if (b.fairValue !== null && a.fairValue !== null) {
          fairValueChange = b.fairValue !== 0 ? Math.round(((a.fairValue - b.fairValue) / Math.abs(b.fairValue)) * 1000) / 10 : null;
          const scale = Math.max(Math.abs(a.fairValue), Math.abs(b.fairValue));
          if (scale > 0 && Math.abs(a.fairValue - b.fairValue) / scale > tolerance) {kinds.push('fairValue');}
        } else if ((b.fairValue === null) !== (a.fairValue === null)) {
          kinds.push('fairValue');
        }
      }
    }
    if (kinds.length === 0) {continue;}

    const drivers: DriverChange[] = [];
    if (a && b && !a.error && !b.error) {
      for (const key of DRIVERS) {
        if (driverMoved(key, b[key], a[key])) {drivers.push({ key, before: b[key], after: a[key] });}
      }
      if (!sameList(b.dataWarnings ?? [], a.dataWarnings ?? [])) {drivers.push({ key: 'dataWarnings', before: b.dataWarnings ?? [], after: a.dataWarnings ?? [] });}
      if (!sameList(b.dataDisagree, a.dataDisagree)) {drivers.push({ key: 'dataDisagree', before: b.dataDisagree, after: a.dataDisagree });}
      if (!sameList(b.missingData, a.missingData)) {drivers.push({ key: 'missingData', before: b.missingData, after: a.missingData });}
    }
    changes.push({ ticker, name: (a ?? b)!.name, kinds, before: b, after: a, fairValueChange, drivers });
  }

  // Verdict changes first, then by size of the fair value move
  const rank = (c: StockChange) => (c.kinds.includes('verdict') ? 0 : c.kinds.includes('error') ? 1 : 2);
  changes.sort((x, y) => rank(x) - rank(y) || Math.abs(y.fairValueChange ?? 0) - Math.abs(x.fairValueChange ?? 0));
  return { counts: { before: countVerdicts(before.rows), after: countVerdicts(after.rows) }, changes };
}

const fmt = (v: unknown): string => {
  if (v === null || v === undefined) {return '—';}
  if (typeof v === 'number') {return Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 1000) / 1000);}
  if (Array.isArray(v)) {return v.length ? v.join(', ') : 'none';}
  return String(v);
};

/** The comparison as a Markdown report. */
export function formatComparison(before: Snapshot, after: Snapshot, cmp: SnapshotComparison): string {
  const c = cmp.counts;
  const lines = [
    `# Verdict snapshot comparison`,
    '',
    `Before: ${before.takenAt} (${before.rows.length} stocks) · After: ${after.takenAt} (${after.rows.length} stocks)`,
    '',
    '| | BUY | WAIT | AVOID |',
    '|---|---|---|---|',
    `| Before | ${c.before.BUY} | ${c.before.WAIT} | ${c.before.AVOID} |`,
    `| After | ${c.after.BUY} | ${c.after.WAIT} | ${c.after.AVOID} |`,
    '',
  ];
  if (cmp.changes.length === 0) {
    lines.push(`No verdict changed and no fair value moved more than ${FAIR_VALUE_TOLERANCE * 100}%.`);
    return lines.join('\n') + '\n';
  }
  lines.push(`## Changes (${cmp.changes.length})`, '');
  for (const ch of cmp.changes) {
    const b = ch.before;
    const a = ch.after;
    const verdict = `${b?.recommendation ?? '—'} → ${a?.recommendation ?? '—'}`;
    const fv = `fair value ${fmt(b?.fairValue)} → ${fmt(a?.fairValue)}${ch.fairValueChange !== null ? ` (${ch.fairValueChange > 0 ? '+' : ''}${ch.fairValueChange}%)` : ''}`;
    lines.push(`### ${ch.ticker} ${ch.name}: ${verdict}, ${fv}, price ${fmt(a?.price ?? b?.price)}`);
    if (ch.kinds.includes('added')) {lines.push('- new in this snapshot');}
    if (ch.kinds.includes('removed')) {lines.push('- not in this snapshot');}
    if (ch.kinds.includes('error')) {lines.push(`- error: ${fmt(b?.error)} → ${fmt(a?.error)}`);}
    for (const d of ch.drivers) {lines.push(`- ${d.key}: ${fmt(d.before)} → ${fmt(d.after)}`);}
    lines.push('');
  }
  return lines.join('\n');
}

/** One raw figure: the company's official one vs Yahoo's for the same fiscal year (step 5w) */
export interface OfficialCheck {
  ticker: string;
  field: 'netIncome' | 'equity' | 'sharesOutstanding' | 'operatingCashFlow';
  official: number;
  yahoo: number | null;
  /** (Yahoo − official) ÷ official, percent */
  diffPct: number | null;
  /** Within 1% (the agreement band of DATA_PLAN §3) */
  ok: boolean;
}

/**
 * Compares Yahoo's annual statement rows with the hand-checked official
 * figures (handChecked.fixtures.ts) for the same fiscal year end. A missing
 * Yahoo row counts as not ok.
 */
export function checkOfficialFigures(
  c: HandCheckedCompany,
  history: Pick<FinancialHistory, 'incomeAnnual' | 'balanceAnnual' | 'cashFlowAnnual'> | null | undefined
): OfficialCheck[] {
  const sameYear = (rows: FinancialPeriod[] | undefined) => rows?.find((p) => p.endDate.slice(0, 10) === c.fiscalYearEnd);
  const inc = sameYear(history?.incomeAnnual);
  const bal = sameYear(history?.balanceAnnual);
  const cf = sameYear(history?.cashFlowAnnual);
  const pairs: [OfficialCheck['field'], number, number | null | undefined][] = [
    ['netIncome', c.netIncome, inc?.netIncome],
    ['equity', c.equity, bal?.shareholderEquity],
    ['sharesOutstanding', yearEndShares(c), bal?.sharesOutstanding],
    ['operatingCashFlow', c.operatingCashFlow, cf?.operatingCashFlow],
  ];
  return pairs.map(([field, official, y]) => {
    const yahoo = typeof y === 'number' && Number.isFinite(y) ? y : null;
    const diffPct = yahoo !== null ? Math.round(((yahoo - official) / official) * 10000) / 100 : null;
    return { ticker: c.ticker, field, official, yahoo, diffPct, ok: diffPct !== null && Math.abs(diffPct) <= 1 };
  });
}

export function formatOfficialChecks(checks: OfficialCheck[]): string {
  const lines = ['## Official figures vs Yahoo (hand-checked companies)', '', '| Stock | Figure | Official | Yahoo | Difference | |', '|---|---|---|---|---|---|'];
  for (const c of checks) {
    lines.push(`| ${c.ticker} | ${c.field} | ${fmt(c.official)} | ${fmt(c.yahoo)} | ${c.diffPct === null ? '—' : `${c.diffPct}%`} | ${c.ok ? 'ok' : '**check**'} |`);
  }
  return lines.join('\n') + '\n';
}

// --- Missing-field check (ENGINE_SPEC step 5aa) ---------------------------

// Field list and limits live in lib/screener/fieldCoverage.ts (shared with the live screener)
export { KEY_FIELDS, COVERAGE_LIMITS, type KeyField, type FieldCoverage } from '@/lib/screener/fieldCoverage';

const anyRow = (rows: FinancialPeriod[] | undefined, key: keyof FinancialPeriod) =>
  (rows ?? []).some((p) => num(p[key]) !== null);

/** Whether each key input is present (statement fields: in any annual row) */
export function fieldPresence(inputs: Pick<StockInputs, 'stockData' | 'financialHistory' | 'priceHistory'>): Record<KeyField, boolean> {
  const h = inputs.financialHistory;
  const f = inputs.stockData.financials;
  return {
    revenue: anyRow(h?.incomeAnnual, 'revenue'),
    netIncome: anyRow(h?.incomeAnnual, 'netIncome'),
    operatingCashFlow: anyRow(h?.cashFlowAnnual, 'operatingCashFlow'),
    capex: anyRow(h?.cashFlowAnnual, 'capitalExpenditures'),
    equity: anyRow(h?.balanceAnnual, 'shareholderEquity'),
    // The quote's figure, or any annual statement's
    debt: num(inputs.stockData.balanceSheet.totalDebt) !== null || anyRow(h?.balanceAnnual, 'totalDebt'),
    shares: anyRow(h?.balanceAnnual, 'sharesOutstanding'),
    eps: num(f.eps) !== null,
    // Counted only when backed by enough analysts for the model to use it (NEC fell to 1 on Yahoo, 2026-12)
    analystEstimate: num(f.forwardEps) !== null && (f.forwardEpsAnalysts ?? 0) >= DEFAULT_ENGINE_PARAMS.dcf.forecastMinAnalysts,
    priceHistory: (inputs.priceHistory?.length ?? 0) > 0,
  };
}

/** Share of the analysed stocks (failed fetches left out) that have each field; null when no row records fields */
export function fieldCoverage(snapshot: Snapshot): FieldCoverage[] | null {
  return coverageOf(snapshot.rows);
}

export interface CoverageAlert { field: KeyField; before: number | null; after: number; reason: 'low' | 'drop' }

export function coverageAlerts(before: Snapshot | null, after: Snapshot, limits = COVERAGE_LIMITS): CoverageAlert[] {
  const now = fieldCoverage(after);
  if (!now) {return [];}
  const prev = before ? fieldCoverage(before) : null;
  const alerts: CoverageAlert[] = [];
  for (const c of now) {
    const was = prev?.find((p) => p.field === c.field)?.share ?? null;
    if (was !== null && was - c.share >= limits.maxDrop) {
      alerts.push({ field: c.field, before: was, after: c.share, reason: 'drop' });
    } else if (c.share < limits.minShare) {
      alerts.push({ field: c.field, before: was, after: c.share, reason: 'low' });
    }
  }
  return alerts;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Warning block for the top of the report ('' when nothing is wrong) */
export function formatCoverageAlerts(alerts: CoverageAlert[]): string {
  if (alerts.length === 0) {return '';}
  const lines = alerts.map((a) =>
    a.reason === 'drop'
      ? `- **${a.field}**: ${pct(a.before!)} → ${pct(a.after)} of stocks since the last run`
      : `- **${a.field}**: only ${pct(a.after)} of stocks have it`
  );
  return `## ⚠ Missing data across the scan\n\nA data source may have changed. Check these before trusting the changes below.\n\n${lines.join('\n')}\n\n`;
}

/** Coverage table for the end of the report */
export function formatCoverage(before: Snapshot | null, after: Snapshot): string {
  const now = fieldCoverage(after);
  if (!now) {return '';}
  const prev = before ? fieldCoverage(before) : null;
  const rows = now.map((c) => {
    const was = prev?.find((p) => p.field === c.field);
    return `| ${c.field} | ${was ? pct(was.share) : '—'} | ${pct(c.share)} (${c.have}/${c.of}) |`;
  });
  return `## Field coverage\n\n| Field | Before | Now |\n|---|---|---|\n${rows.join('\n')}\n`;
}

/** Suffix of snapshots that covered only some stocks (`SNAPSHOT_TICKERS`). */
export const PARTIAL_SUFFIX = '-partial.json';

/**
 * Which earlier snapshot a run is compared with (fixed 2026-12-10). Always the
 * latest **full** scan: a partial run never becomes the base, so a full scan
 * after a quick one-stock check still compares all 225 stocks. `wanted`
 * (`SNAPSHOT_BASE`) picks any file by name, partial or not.
 */
export function pickBaseSnapshot(files: readonly string[], current: string, wanted?: string): string | null {
  const candidates = files.filter((f) => f.endsWith('.json') && f !== current).sort();
  if (wanted) {
    return candidates.find((f) => f === wanted || f === `${wanted}.json`) ?? null;
  }
  return candidates.filter((f) => !f.endsWith(PARTIAL_SUFFIX)).at(-1) ?? null;
}

/** Report file: partial runs write their own, so the full scan's report survives a quick check. */
export const comparisonFile = (partial: boolean): string => (partial ? 'comparison-partial.md' : 'comparison.md');

/** One stock judged by today's model and by the split model (ENGINE_SPEC §10.3 step 7) */
export interface SplitPair {
  ticker: string;
  name: string;
  off: Pick<Verdict, 'recommendation' | 'scores' | 'confidence'>;
  on: Pick<Verdict, 'recommendation' | 'scores' | 'confidence' | 'split' | 'caps'>;
}

/**
 * Report for `SNAPSHOT_SPLIT=1` (CALCULATIONS §6.8): verdict counts under both
 * models, every stock whose verdict changes with the gates that decided it,
 * and how often each new gate fires.
 */
export function formatSplitComparison(pairs: SplitPair[], takenAt: string, sources?: SnapshotSources): string {
  const recs = ['BUY', 'WAIT', 'AVOID'] as const;
  const count = (pick: (p: SplitPair) => string) => recs.map((r) => `${r} ${pairs.filter((p) => pick(p) === r).length}`).join(', ');
  const changed = pairs.filter((p) => p.off.recommendation !== p.on.recommendation);
  const gateCounts = new Map<string, number>();
  for (const p of pairs) {
    for (const g of new Set((p.on.caps ?? []).map((c) => c.gate))) {gateCounts.set(g, (gateCounts.get(g) ?? 0) + 1);}
  }
  const exp = pairs.map((p) => p.on.split?.expectations).filter((e): e is number => e != null).sort((a, b) => a - b);
  const median = exp.length ? exp[Math.floor(exp.length / 2)] : null;
  const lines = [
    '# Split model vs today\'s model',
    '',
    `Run ${takenAt}, ${pairs.length} stocks, same inputs for both models.`,
    '',
    ...(sources ? [formatSources(sources).trimEnd(), ''] : []),
    `- Today's model: ${count((p) => p.off.recommendation)}`,
    `- Split model: ${count((p) => p.on.recommendation)}`,
    `- Verdict changed: ${changed.length}`,
    `- Expectations: median ${median ?? '—'}, ≥ 8: ${exp.filter((e) => e >= 8).length}, ≤ 2: ${exp.filter((e) => e <= 2).length}`,
    '',
    '## Stocks per gate (split model)',
    '',
    '| Gate | Stocks |',
    '|---|---|',
    ...[...gateCounts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([g, n]) => `| ${g} | ${n} |`),
    '',
    '## Verdict changed',
    '',
    '| Stock | Today | Split | Overall today → split | Q / V / E | Gates |',
    '|---|---|---|---|---|---|',
    ...changed.map((p) => {
      const s = p.on.split;
      const caps = (p.on.caps ?? []).map((c) => `${c.gate}: ${c.reason}`).join('; ');
      return `| ${p.ticker} ${p.name} | ${p.off.recommendation} | ${p.on.recommendation} | ${p.off.scores.overall} → ${p.on.scores.overall} | ${s ? `${s.quality} / ${s.value} / ${s.expectations}` : '—'} | ${caps} |`;
    }),
    '',
    ...gate5Candidates(pairs),
  ];
  return lines.join('\n');
}

/** Thresholds tried for gate 5 (Expectations ≥ threshold → at most WAIT), ENGINE_SPEC step 8 */
export const GATE5_CANDIDATES = [8, 8.5, 9, 9.5] as const;

/**
 * Gate 5 is not built: this shows, per candidate threshold, how many stocks
 * reach it and which split-model BUYs it would cap, so the owner can choose
 * one (CALCULATIONS §6.8).
 */
export function gate5Candidates(pairs: SplitPair[]): string[] {
  const buys = pairs.filter((p) => p.on.recommendation === 'BUY');
  const e = (p: SplitPair) => p.on.split?.expectations ?? null;
  return [
    '## Gate 5 (Expectations cap): candidate thresholds',
    '',
    '| Threshold | Stocks at or above | BUYs it would cap |',
    '|---|---|---|',
    ...GATE5_CANDIDATES.map((t) => {
      const capped = buys.filter((p) => (e(p) ?? -1) >= t).map((p) => p.ticker);
      return `| ≥ ${t} | ${pairs.filter((p) => (e(p) ?? -1) >= t).length} | ${capped.length ? capped.join(', ') : 'none'} |`;
    }),
    '',
    '| BUY (split model) | Quality | Value | Expectations |',
    '|---|---|---|---|',
    ...buys.map((p) => `| ${p.ticker} ${p.name} | ${p.on.split?.quality ?? '—'} | ${p.on.split?.value ?? '—'} | ${e(p) ?? '—'} |`),
    '',
  ];
}
