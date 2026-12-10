import { z } from 'zod';

/** Request bodies of the portfolio API (CALCULATIONS §11). */
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
const pct = z.number().gt(0).lt(1);

export const newPositionRequest = z.object({
  ticker: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9.\-^=]+$/),
  account: z.enum(['nisa', 'taxable']),
  buyPrice: z.number().positive(),
  shares: z.number().int().positive(),
  boughtOn: date,
  notes: z.string().max(500).nullish(),
});

export const saleRequest = z.object({
  positionId: z.number().int().positive(),
  soldOn: date,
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
