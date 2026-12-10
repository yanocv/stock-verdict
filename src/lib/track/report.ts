import { summarize, TRACK_RULES, type CohortResult, type TrackSummary } from './evaluate';

const pct = (v: number | null) => (v === null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`);

function summaryBlock(title: string, s: TrackSummary): string {
  const judgement =
    s.judgement === 'preliminary'
      ? `**Preliminary.** No conclusion until ${TRACK_RULES.minCompleteCohorts} cohorts have finished their 12-month hold and there are at least ${TRACK_RULES.minBuys} BUYs.`
      : s.judgement === 'works'
        ? '**Works by the rules:** the basket beat TOPIX after costs at both 6 and 12 months, stops included.'
        : '**Does not work by the rules:** the basket did not beat TOPIX after costs at both 6 and 12 months.';
  const rows = s.horizons
    .map((h) => `| ${h.months} months | ${h.completeCohorts} | ${pct(h.avgExcess)} | ${pct(h.avgExcessNoStop)} | ${h.beatShare === null ? '—' : `${Math.round(h.beatShare * 100)}%`} | ${h.worstDrawdown === null ? '—' : pct(-h.worstDrawdown)} |`)
    .join('\n');
  return `## ${title}

Counted cohorts: ${s.counted} · BUYs: ${s.buys} · months with no BUY: ${s.emptyMonths}

| Hold | Finished cohorts | Average vs TOPIX (stops) | Average vs TOPIX (no stop) | Cohorts beating TOPIX | Worst basket drawdown |
|---|---|---|---|---|---|
${rows}

${judgement}
`;
}

function cohortBlock(r: CohortResult): string {
  const c = r.cohort;
  const tags = [c.pilot ? 'pilot, not counted' : null, r.onSchedule ? null : 'late run, not counted', c.engineVersionId === null ? null : `engine v${c.engineVersionId}`]
    .filter(Boolean)
    .join(' · ');
  const head = `### ${c.month}: ${c.tickers.length} BUY${c.tickers.length === 1 ? '' : 's'}${tags ? ` (${tags})` : ''}

Run ${c.runAt.slice(0, 16).replace('T', ' ')} UTC · entry ${r.entryDate ?? 'next trading day close (not yet)'}
`;
  if (c.tickers.length === 0) {
    return `${head}\nNo BUY this month.\n`;
  }
  const horizons = r.horizons
    .map((h) => `| ${h.months} months | ${h.status}${h.endDate ? ` (${h.endDate})` : ''} | ${pct(h.basket)} | ${pct(h.basketNoStop)} | ${pct(h.benchmark)} | ${pct(h.excess)} | ${h.maxDrawdown === null ? '—' : pct(-h.maxDrawdown)} |`)
    .join('\n');
  const h = r.horizons[r.horizons.length - 1]!;
  const stocks = h.stocks.map((s) => `${s.ticker} ${pct(s.ret)}${s.exitReason && s.exitReason !== 'to-date' && s.exitReason !== 'held' ? ` (${s.exitReason} ${s.exitDate})` : ''}`).join(' · ');
  return `${head}
| Hold | Status | Basket (stops) | Basket (no stop) | TOPIX | vs TOPIX | Drawdown |
|---|---|---|---|---|---|---|
${horizons}

Stocks (12-month view, stops): ${stocks}
`;
}

/** The track-record report (CALCULATIONS §12): overall, per engine version, then each cohort. */
export function formatTrackRecord(results: readonly CohortResult[], generatedAt: string): string {
  const versions = [...new Set(results.filter((r) => !r.cohort.pilot && r.onSchedule).map((r) => r.cohort.engineVersionId))];
  const perVersion = versions.length > 1
    ? versions.map((v) => summaryBlock(`Engine v${v ?? '?'}`, summarize(results.filter((r) => r.cohort.engineVersionId === v)))).join('\n')
    : '';
  return `# TOPIX track record

Generated ${generatedAt}. Rules fixed 2026-11-30 (ENGINE_SPEC §10.5): monthly screener BUYs, equal weight, entry at the next trading day's close, ${TRACK_RULES.stopPct * 100}% stop on daily closes, ${TRACK_RULES.costPerSide * 100}% cost per side, benchmark ${TRACK_RULES.benchmark} (TOPIX ETF, dividend-adjusted). Returns until a period ends are "in progress" and change daily.

${summaryBlock('All counted cohorts', summarize(results))}
${perVersion}
## Cohorts

${results.length ? results.map(cohortBlock).join('\n') : 'No cohorts yet. Run `npm run cohort` on the first trading day of a month.\n'}`;
}
