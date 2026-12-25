import { NextResponse } from 'next/server';
import { withTimeout } from '@/lib/demo/savedData';
import { indexSeries, type ChartBar } from '@/lib/markets/indexSeries';
import type { Market } from '@/lib/markets/marketClose';
import { determineMacroRegime, type MacroRegime } from '@/lib/scoring/macroRegime';
import { fetchMacroData } from '@/lib/services/macroService';
import { yf } from '@/lib/services/yahooFinance';

/** Where an index trades, shown under its name on Home */
export type IndexPlace = 'tokyo' | 'newYork' | 'currency';

export interface MarketIndex {
  symbol: string;
  name: string;
  place: IndexPlace;
  /** The last finished close (CALCULATIONS §3.3) */
  close: number;
  /** % change against the close before it */
  changePct: number;
  /** Recent finished closes for the sparkline, oldest first */
  spark: number[];
}

/**
 * The market condition every verdict uses right now (CALCULATIONS §3.3): the same
 * `determineMacroRegime` on the same macro data as a stock check, so Home shows
 * exactly the extra discount a BUY needs today.
 */
export interface MarketCondition {
  regime: MacroRegime;
  /** Extra margin of safety a BUY needs, % (0, 5 or 10) */
  mosBonus: number;
}

export interface MarketDashboardData {
  indices: MarketIndex[];
  /** Null when the macro data couldn't be read in time; Home then shows the indices only */
  condition: MarketCondition | null;
  fetchedAt: string;
}

/** The macro data behind the condition is slower than the prices; past this, Home shows the indices without it */
const CONDITION_TIMEOUT_MS = 10_000;

/** Calendar days of daily bars read per index: enough for the sparkline's sessions */
const HISTORY_DAYS = 100;

/** Past this, an index is left out (Home shows the others) */
const INDEX_TIMEOUT_MS = 10_000;

async function fetchCondition(): Promise<MarketCondition | null> {
  try {
    const macro = await withTimeout(fetchMacroData(), CONDITION_TIMEOUT_MS);
    const { regime, marginOfSafetyBonus } = determineMacroRegime(macro);
    return { regime, mosBonus: marginOfSafetyBonus };
  } catch (err) {
    console.warn('[market] condition unavailable:', err);
    return null;
  }
}

const SYMBOLS: { symbol: string; name: string; place: IndexPlace; market: Market }[] = [
  // Home's order (Figma 01, Home · wide): Japan, US, then the yen
  { symbol: '^N225', name: 'Nikkei 225', place: 'tokyo', market: 'JP' },
  // Yahoo has no prices for the TOPIX index itself; the TOPIX ETF stands in, as for beta and the track record
  { symbol: '1306.T', name: 'TOPIX ETF (1306)', place: 'tokyo', market: 'JP' },
  { symbol: '^GSPC', name: 'S&P 500', place: 'newYork', market: 'US' },
  // Trades round the clock; cut at the New York close like the macro data
  { symbol: 'JPY=X', name: 'USD/JPY', place: 'currency', market: 'US' },
];

async function fetchIndex(meta: (typeof SYMBOLS)[number], now: Date): Promise<MarketIndex | null> {
  try {
    const period1 = new Date(now.getTime() - HISTORY_DAYS * 86_400_000);
    const chart = (await withTimeout(yf.chart(meta.symbol, { period1, interval: '1d' }), INDEX_TIMEOUT_MS)) as unknown as { quotes?: ChartBar[] };
    const series = indexSeries(chart.quotes ?? [], meta.market, now);
    return series ? { symbol: meta.symbol, name: meta.name, place: meta.place, ...series } : null;
  } catch (err) {
    console.warn(`[market] ${meta.symbol} unavailable:`, err);
    return null;
  }
}

export async function GET() {
  const now = new Date();
  const [indices, condition] = await Promise.all([
    Promise.all(SYMBOLS.map((s) => fetchIndex(s, now))),
    fetchCondition(),
  ]);
  const data: MarketDashboardData = {
    indices: indices.filter((x): x is MarketIndex => x !== null),
    condition,
    fetchedAt: now.toISOString(),
  };
  return NextResponse.json(data, {
    headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
  });
}
