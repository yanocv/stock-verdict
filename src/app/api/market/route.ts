import { NextResponse } from 'next/server';
import { withTimeout } from '@/lib/demo/savedData';
import { determineMacroRegime, type MacroRegime } from '@/lib/scoring/macroRegime';
import { fetchMacroData } from '@/lib/services/macroService';
import { yf } from '@/lib/services/yahooFinance';
import type { IndexTrend } from '@/types/macro';

export interface MarketIndex {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
  region: 'US' | 'JP' | 'FX';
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
  /** Nikkei 225 against its 200-day average and 52-week high, at the last Tokyo close */
  nikkeiTrend: IndexTrend | null;
}

export interface MarketDashboardData {
  indices: MarketIndex[];
  /** Null when the macro data couldn't be read in time; Home then shows the tiles only */
  condition: MarketCondition | null;
  fetchedAt: string;
}

/** The macro data behind the condition is slower than the quotes; past this, Home shows the tiles without it */
const CONDITION_TIMEOUT_MS = 10_000;

async function fetchCondition(): Promise<MarketCondition | null> {
  try {
    const macro = await withTimeout(fetchMacroData(), CONDITION_TIMEOUT_MS);
    const { regime, marginOfSafetyBonus } = determineMacroRegime(macro);
    return { regime, mosBonus: marginOfSafetyBonus, nikkeiTrend: macro.nikkeiTrend };
  } catch (err) {
    console.warn('[market] condition unavailable:', err);
    return null;
  }
}

const SYMBOLS = [
  // Home's tile order (Figma 01, Home): Japan, US, then the yen
  { symbol: '^N225', name: 'Nikkei 225', region: 'JP' as const },
  // Yahoo has no quote for the TOPIX index itself; the TOPIX ETF stands in, as for beta and the track record
  { symbol: '1306.T', name: 'TOPIX ETF (1306)', region: 'JP' as const },
  { symbol: '^GSPC', name: 'S&P 500', region: 'US' as const },
  { symbol: '^IXIC', name: 'Nasdaq', region: 'US' as const },
  { symbol: '^DJI', name: 'Dow', region: 'US' as const },
  { symbol: '^VIX', name: 'VIX', region: 'US' as const },
  { symbol: 'JPY=X', name: 'USD/JPY', region: 'FX' as const },
];

export async function GET() {
  try {
    const [quotes, condition] = await Promise.all([
      Promise.allSettled(
        SYMBOLS.map((s) =>
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (yf as any).quote(s.symbol).catch(() => null),
        ),
      ),
      fetchCondition(),
    ]);

    const indices: MarketIndex[] = quotes
      .map((result, i) => {
        const meta = SYMBOLS[i]!;
        if (result.status === 'rejected' || !result.value) {return null;}
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const q: any = result.value;
        const price = q.regularMarketPrice ?? q.price ?? 0;
        const change = q.regularMarketChange ?? 0;
        const changePct = q.regularMarketChangePercent ?? 0;
        if (!price) {return null;}
        return {
          symbol: meta.symbol,
          name: meta.name,
          price,
          change,
          changePct,
          region: meta.region,
        };
      })
      .filter((x): x is MarketIndex => x !== null);

    const data: MarketDashboardData = {
      indices,
      condition,
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch (err) {
    console.error('[market] failed:', err);
    return NextResponse.json({ indices: [], condition: null, fetchedAt: new Date().toISOString() }, { status: 500 });
  }
}