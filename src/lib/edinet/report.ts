import type { FigureCheck } from './sync';
import type { EdinetFigures } from './xbrlCsv';

export interface CompanyCheck {
  ticker: string;
  name: string;
  /** Null when no annual report with a CSV is on file */
  periodEnd: string | null;
  docId: string | null;
  figures: EdinetFigures | null;
  checks: FigureCheck[];
  error?: string;
}

const FIELDS: FigureCheck['field'][] = ['revenue', 'netIncome', 'equity', 'operatingCashFlow', 'capex', 'sharesOutstanding'];

const pct = (d: number | null) => (d == null ? '—' : !Number.isFinite(d) ? '∞' : `${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`);
const num = (n: number | null) => (n == null ? '—' : Math.round(n).toLocaleString('en-US'));

/** Markdown report of `npm run edinet-check` (CALCULATIONS §2.3): Yahoo vs EDINET per figure. */
export function formatEdinetCheck(companies: CompanyCheck[], runAt: string): string {
  const out: string[] = [`# EDINET vs Yahoo, ${runAt}`, '', `${companies.length} companies. Agree = within 1% (DATA_PLAN §3). EDINET is the company's own annual securities report; where they disagree, EDINET is right unless the periods differ.`, ''];

  out.push('| Figure | Agree | Disagree | Split since year end | Yahoo missing | EDINET missing |', '|---|---|---|---|---|---|');
  for (const f of FIELDS) {
    const all = companies.flatMap((c) => c.checks.filter((k) => k.field === f));
    const n = (s: FigureCheck['status']) => all.filter((k) => k.status === s).length;
    out.push(`| ${f} | ${n('agree')} | ${n('disagree')} | ${n('split')} | ${n('yahoo-missing')} | ${n('edinet-missing')} |`);
  }

  const disagreements = companies.flatMap((c) => c.checks.filter((k) => k.status === 'disagree').map((k) => ({ c, k })));
  disagreements.sort((a, b) => Math.abs(b.k.diff ?? 0) - Math.abs(a.k.diff ?? 0));
  out.push('', `## Disagreements (${disagreements.length})`, '');
  if (disagreements.length > 0) {
    out.push('| Ticker | Company | Year end | Figure | EDINET | Yahoo | Yahoo vs EDINET |', '|---|---|---|---|---|---|---|');
    for (const { c, k } of disagreements) {
      out.push(`| ${c.ticker} | ${c.name} | ${c.periodEnd} | ${k.field} | ${num(k.edinet)} | ${num(k.yahoo)} | ${pct(k.diff)} |`);
    }
  }

  const unread = companies.filter((c) => c.figures && c.checks.some((k) => k.status === 'edinet-missing'));
  out.push('', `## Figures not found in the filing (${unread.length} companies)`, '', 'Element names to add in `xbrlCsv.ts` CANDIDATES, or figures the company does not report.', '');
  for (const c of unread) {
    const missing = c.checks.filter((k) => k.status === 'edinet-missing').map((k) => k.field);
    out.push(`- ${c.ticker} ${c.name} (${c.figures?.standard}${c.figures?.consolidated ? '' : ', parent only'}): ${missing.join(', ')}`);
  }

  const none = companies.filter((c) => !c.figures);
  out.push('', `## No annual report read (${none.length})`, '');
  for (const c of none) {
    out.push(`- ${c.ticker} ${c.name}: ${c.error ?? 'no annual report with a CSV in the index'}`);
  }
  return out.join('\n') + '\n';
}
