import { z } from 'zod';

/** Request bodies of the portfolio API (CALCULATIONS §11). */

/** A real calendar day as YYYY-MM-DD: 2026-02-31 fails */
export function isCalendarDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {return false;}
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/**
 * The latest date a buy or sale may carry: tomorrow in UTC, so "today"
 * passes in every time zone (Tokyo is up to 9 hours ahead of UTC) while a
 * date that hasn't come anywhere yet fails
 */
export const latestTradeDate = (now = new Date()): string => new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);

const tradeDate = z
  .string()
  .refine(isCalendarDate, 'a real date, YYYY-MM-DD')
  .refine((d) => d <= latestTradeDate(), 'not in the future');
const pct = z.number().gt(0).lt(1);

export const newPositionRequest = z.object({
  ticker: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9.\-^=]+$/),
  account: z.enum(['nisa', 'taxable']),
  buyPrice: z.number().positive(),
  shares: z.number().int().positive(),
  boughtOn: tradeDate,
  notes: z.string().max(500).nullish(),
});

/** The sale date must also be on or after the buy date: the store checks that, since it knows the position */
export const saleRequest = z.object({
  positionId: z.number().int().positive(),
  soldOn: tradeDate,
  shares: z.number().int().positive(),
  price: z.number().positive(),
});

export const rulesRequest = z.object({
  stopLossPct: pct,
  trailingStopPct: pct,
  takeProfit: z.object({
    firstShare: pct,
    secondStepAbove: z.number().min(0).lt(1),
    secondShareOfRest: pct,
  }),
  riskPerTradePct: pct,
  maxStockPct: z.number().gt(0).max(1),
  maxSectorPct: z.number().gt(0).max(1),
});

export const cashRequest = z.object({ cashJpy: z.number().min(0).max(1e13) });

export const markReadRequest = z.union([z.object({ id: z.number().int().positive() }), z.object({ all: z.literal(true) })]);
