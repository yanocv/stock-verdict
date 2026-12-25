import { createHash } from 'node:crypto';
import type { Verdict, VerdictCap, VerdictRecommendation } from '@/types';
import type { EngineParams } from '@/lib/scoring/params';
import { isJapaneseTicker } from '@/lib/scoring/japanFilter';
import { num, numOrNull, placeholders, type Db } from './client';

/** Everything recorded for one verdict. */
export interface VerdictLogEntry {
  stock: {
    ticker: string;
    name: string;
    sector: string;
    industry: string;
    currency: string;
    financialCurrency: string;
  };
  source: 'full' | 'screener';
  price: number;
  /** Date of the price the verdict used (YYYY-MM-DD), when known */
  dataAsOf: string | null;
  verdict: Verdict;
  fairValue: {
    bear: number | null;
    bull: number | null;
    method: string | null;
    /** 'capped', 'currency-mismatch' or 'non-operating-earnings' */
    note: string | null;
  };
  regime: string | null;
  /** Extra discount the market regime asked for (decimal) */
  regimeMosBonus: number | null;
  params: EngineParams;
  /** Git commit or app version, when known */
  appVersion?: string | null;
  /** Raw inputs, stored as JSON for re-checking later */
  inputs: {
    financials?: unknown;
    balanceSheet?: unknown;
    dcf?: unknown;
    technicals?: unknown;
    macro?: unknown;
    research?: unknown;
  };
}

/** A logged verdict as read back (main columns; raw inputs stay in verdict_inputs). */
export interface StoredVerdict {
  id: number;
  ticker: string;
  createdAt: string;
  source: 'full' | 'screener';
  price: number;
  recommendation: VerdictRecommendation;
  scoreOverall: number;
  confidence: number;
  fairValue: number | null;
  fairValueBear: number | null;
  fairValueBull: number | null;
  rewardToRisk: number | null;
  /** Split model only (CALCULATIONS §6.8); null when it was off */
  scoreQuality: number | null;
  scoreExpectations: number | null;
  caps: VerdictCap[] | null;
  engineVersionId: number;
}

/** The verdict log: an append-only decision journal. */
export interface VerdictLog {
  /** Appends a verdict; returns its id. Verdicts are never changed afterwards. */
  save(entry: VerdictLogEntry): Promise<number>;
  /** Most recent verdict for a ticker, optionally of one source. */
  latest(ticker: string, source?: 'full' | 'screener'): Promise<StoredVerdict | null>;
  /** Verdicts, newest first. */
  list(filter?: { ticker?: string; since?: string; source?: 'full' | 'screener'; limit?: number }): Promise<StoredVerdict[]>;
}

/** Stable hash of the parameter set, so identical params share one engine version. */
export function hashParams(params: EngineParams): string {
  return createHash('sha256').update(JSON.stringify(params)).digest('hex').slice(0, 16);
}

const json = (v: unknown): string | null => (v === undefined ? null : JSON.stringify(v));

const UPSERT_STOCK = `
  INSERT INTO stocks (ticker, name, market, sector, industry, currency, financial_currency, updated_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  ON CONFLICT (ticker) DO UPDATE SET name = excluded.name, sector = excluded.sector,
    industry = excluded.industry, currency = excluded.currency,
    financial_currency = excluded.financial_currency, updated_at = excluded.updated_at`;
const INSERT_VERDICT = `
  INSERT INTO verdicts (ticker, engine_version_id, created_at, data_as_of, source, price, recommendation,
    score_overall, confidence, score_valuation, score_financials, score_health, score_technical,
    score_macro, score_news, fair_value, fair_value_bear, fair_value_bull, fair_value_method,
    fair_value_note, suggested_buy, reward_to_risk, regime, regime_mos_bonus, missing_data_json, reasons_json,
    score_quality, score_expectations, caps_json)
  VALUES (${placeholders(29)})
  RETURNING id`;
const INSERT_INPUTS = `
  INSERT INTO verdict_inputs (verdict_id, financials_json, balance_sheet_json, dcf_json, technicals_json, macro_json, research_json)
  VALUES ($1, $2, $3, $4, $5, $6, $7)`;

const toStored = (r: Record<string, unknown>): StoredVerdict => ({
  id: num(r.id),
  ticker: String(r.ticker),
  createdAt: String(r.created_at),
  source: r.source as StoredVerdict['source'],
  price: num(r.price),
  recommendation: r.recommendation as VerdictRecommendation,
  scoreOverall: num(r.score_overall),
  confidence: num(r.confidence),
  fairValue: numOrNull(r.fair_value),
  fairValueBear: numOrNull(r.fair_value_bear),
  fairValueBull: numOrNull(r.fair_value_bull),
  rewardToRisk: numOrNull(r.reward_to_risk),
  scoreQuality: numOrNull(r.score_quality),
  scoreExpectations: numOrNull(r.score_expectations),
  caps: r.caps_json == null ? null : (JSON.parse(String(r.caps_json)) as VerdictCap[]),
  engineVersionId: num(r.engine_version_id),
});

/** Same params → same engine version row; a race between two saves resolves to the one row. */
async function engineVersionId(tx: Db, params: EngineParams, appVersion: string | null, at: string): Promise<number> {
  const hash = hashParams(params);
  const inserted = await tx.query<{ id: unknown }>(
    `INSERT INTO engine_versions (params_hash, params_json, app_version, created_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (params_hash) DO NOTHING RETURNING id`,
    [hash, JSON.stringify(params), appVersion, at]
  );
  if (inserted[0]) {return num(inserted[0].id);}
  const found = await tx.query<{ id: unknown }>('SELECT id FROM engine_versions WHERE params_hash = $1', [hash]);
  return num(found[0]?.id);
}

/** The verdict log on an open database. */
export function createVerdictLog(db: Db, now: () => Date = () => new Date()): VerdictLog {
  return {
    async save(entry) {
      const at = now().toISOString();
      const { stock, verdict: v, fairValue: fv } = entry;
      return db.transaction(async (tx) => {
        await tx.query(UPSERT_STOCK, [
          stock.ticker, stock.name, isJapaneseTicker(stock.ticker) ? 'JP' : 'US', stock.sector,
          stock.industry, stock.currency, stock.financialCurrency, at,
        ]);
        const versionId = await engineVersionId(tx, entry.params, entry.appVersion ?? null, at);
        const rows = await tx.query<{ id: unknown }>(INSERT_VERDICT, [
          stock.ticker, versionId, at, entry.dataAsOf, entry.source, entry.price, v.recommendation,
          v.scores.overall, v.confidence, v.scores.valuation, v.scores.financials, v.scores.health,
          v.scores.technical, v.scores.macro, v.scores.news, v.fairValue, fv.bear, fv.bull, fv.method,
          fv.note, v.suggestedBuyPrice, v.rewardToRisk ?? null, entry.regime, entry.regimeMosBonus,
          JSON.stringify(v.missingData), JSON.stringify(v.reasons),
          v.split?.quality ?? null, v.split?.expectations ?? null, v.split ? JSON.stringify(v.caps ?? []) : null,
        ]);
        const id = num(rows[0]?.id);
        const i = entry.inputs;
        await tx.query(INSERT_INPUTS, [id, json(i.financials), json(i.balanceSheet), json(i.dcf), json(i.technicals), json(i.macro), json(i.research)]);
        return id;
      });
    },

    async latest(ticker, source) {
      const rows = source
        ? await db.query('SELECT * FROM verdicts WHERE ticker = $1 AND source = $2 ORDER BY created_at DESC, id DESC LIMIT 1', [ticker, source])
        : await db.query('SELECT * FROM verdicts WHERE ticker = $1 ORDER BY created_at DESC, id DESC LIMIT 1', [ticker]);
      return rows[0] ? toStored(rows[0]) : null;
    },

    async list(filter = {}) {
      const where: string[] = [];
      const args: Array<string | number> = [];
      const add = (column: string, op: string, value: string) => {
        args.push(value);
        where.push(`${column} ${op} $${args.length}`);
      };
      if (filter.ticker) {add('ticker', '=', filter.ticker);}
      if (filter.source) {add('source', '=', filter.source);}
      if (filter.since) {add('created_at', '>=', filter.since);}
      args.push(filter.limit ?? 1000);
      const sql = `SELECT * FROM verdicts ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY created_at DESC, id DESC LIMIT $${args.length}`;
      return (await db.query(sql, args)).map(toStored);
    },
  };
}
