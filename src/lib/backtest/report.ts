import type { SignalResult, StopResult } from './priceSignals';

const pct = (x: number | null) => (x === null ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`);

export interface BacktestMeta {
  runAt: string;
  fromMonth: string;
  universe: number;
  /** Stocks with prices */
  priced: number;
  lastDate: string;
}

/** Markdown report of `npm run backtest` (CALCULATIONS §13). */
export function formatBacktest(results: readonly SignalResult[], meta: BacktestMeta): string {
  const out = [
    `# Price-only backtest, ${meta.runAt.slice(0, 10)}`,
    '',
    `Monthly cohorts from ${meta.fromMonth} to ${meta.lastDate.slice(0, 7)}; ${meta.priced} of ${meta.universe} Nikkei 225 stocks with prices. Rules of ENGINE_SPEC §10.5: entry at the next day's close, −20% stop on weekly closes (no-stop view in brackets), 0.1% per side, equal weight, vs 1306.T (TOPIX with dividends).`,
    '',
    '**Read with care:** the universe is **today\'s** Nikkei 225, so companies that dropped out or went bust are missing (survivorship bias: every row looks better than it was). Compare the rows with each other and with "Every stock", not with zero. Past results don\'t predict future ones.',
    '',
    '| Signal | Cohorts | Stocks per cohort | 6 months vs TOPIX | 12 months vs TOPIX | Beat TOPIX (12 m) | Worst drawdown (12 m) |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const r of results) {
    const h6 = r.summary.horizons.find((h) => h.months === 6);
    const h12 = r.summary.horizons.find((h) => h.months === 12);
    out.push(
      `| ${r.signal.label} | ${h12?.completeCohorts ?? 0} | ${r.avgStocks.toFixed(0)} | ${pct(h6?.avgExcess ?? null)} (${pct(h6?.avgExcessNoStop ?? null)}) | ${pct(h12?.avgExcess ?? null)} (${pct(h12?.avgExcessNoStop ?? null)}) | ${h12?.beatShare == null ? '—' : `${Math.round(h12.beatShare * 100)}%`} | ${pct(h12?.worstDrawdown == null ? null : -h12.worstDrawdown)} |`
    );
  }
  out.push('', 'Cohorts = cohorts that finished 12 months. "vs TOPIX" = average of (basket return − TOPIX return) per cohort, after costs.', '');
  return out.join('\n');
}

/** Stop comparison section (CALCULATIONS §13.1). */
export function formatStopComparison(rows: readonly StopResult[]): string {
  const out = [
    '## Stop rules compared (every stock, same cohorts)',
    '',
    'Same cohorts and costs as above; only the stop changes. Survivorship bias makes every stop look worse than it was (stocks that fell and never came back are missing), so compare the stops with each other.',
    '',
    '| Stop | 6 months vs TOPIX | 12 months vs TOPIX | Positions stopped (12 m) | Worst drawdown (12 m) |',
    '|---|---|---|---|---|',
  ];
  for (const r of rows) {
    out.push(`| ${r.label} | ${pct(r.excess6)} | ${pct(r.excess12)} | ${r.stoppedShare === null ? '—' : `${Math.round(r.stoppedShare * 100)}%`} | ${pct(r.worstDrawdown12 === null ? null : -r.worstDrawdown12)} |`);
  }
  out.push('', 'The no-stop row has no drawdown figure: the basket drawdown is measured with the stop applied.', '');
  return out.join('\n');
}
