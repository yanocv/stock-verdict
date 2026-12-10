/**
 * SQLite schema, step 5 of ENGINE_SPEC §10.3 (verdict log). Mirrors the
 * tables in docs/DATABASE.md; change both together.
 *
 * Dates are ISO-8601 text (UTC). JSON columns hold display-only detail.
 * Verdicts are append-only: triggers refuse UPDATE and DELETE, so the log
 * stays an honest decision journal. company_research caches AI research per
 * stock; api_usage records every paid API call for the budget guard.
 * positions, position_sales, user_rules and alerts hold the portfolio and
 * the daily check (step 5b); stop and take-profit alerts fire once per
 * position (partial unique index).
 */
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS stocks (
  ticker             TEXT PRIMARY KEY,
  name               TEXT,
  market             TEXT NOT NULL CHECK (market IN ('JP', 'US')),
  sector             TEXT,
  industry           TEXT,
  currency           TEXT,
  financial_currency TEXT,
  updated_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS engine_versions (
  id          INTEGER PRIMARY KEY,
  params_hash TEXT NOT NULL UNIQUE,
  params_json TEXT NOT NULL,
  app_version TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verdicts (
  id                INTEGER PRIMARY KEY,
  ticker            TEXT NOT NULL REFERENCES stocks (ticker),
  engine_version_id INTEGER NOT NULL REFERENCES engine_versions (id),
  created_at        TEXT NOT NULL,
  data_as_of        TEXT,
  source            TEXT NOT NULL CHECK (source IN ('full', 'screener')),
  price             REAL NOT NULL,
  recommendation    TEXT NOT NULL CHECK (recommendation IN ('BUY', 'WAIT', 'AVOID')),
  score_overall     REAL NOT NULL,
  confidence        INTEGER NOT NULL,
  score_valuation   REAL,
  score_financials  REAL,
  score_health      REAL,
  score_technical   REAL,
  score_macro       REAL,
  score_news        REAL,
  fair_value        REAL,
  fair_value_bear   REAL,
  fair_value_bull   REAL,
  fair_value_method TEXT,
  fair_value_note   TEXT,
  suggested_buy     REAL,
  reward_to_risk    REAL,
  regime            TEXT,
  regime_mos_bonus  REAL,
  missing_data_json TEXT NOT NULL,
  reasons_json      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verdict_inputs (
  verdict_id         INTEGER PRIMARY KEY REFERENCES verdicts (id),
  financials_json    TEXT,
  balance_sheet_json TEXT,
  dcf_json           TEXT,
  technicals_json    TEXT,
  macro_json         TEXT,
  research_json      TEXT
);

CREATE TABLE IF NOT EXISTS company_research (
  id            INTEGER PRIMARY KEY,
  ticker        TEXT NOT NULL,
  researched_at TEXT NOT NULL,
  model         TEXT NOT NULL,
  research_json TEXT NOT NULL,
  cost_usd      REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS api_usage (
  id            INTEGER PRIMARY KEY,
  at            TEXT NOT NULL,
  purpose       TEXT NOT NULL,
  ticker        TEXT,
  model         TEXT,
  input_tokens  INTEGER,
  output_tokens INTEGER,
  web_searches  INTEGER,
  cost_usd      REAL NOT NULL,
  ok            INTEGER NOT NULL
);

-- Portfolio, rules and alerts (step 5b, CALCULATIONS §11)
CREATE TABLE IF NOT EXISTS positions (
  id           INTEGER PRIMARY KEY,
  ticker       TEXT NOT NULL,
  account      TEXT NOT NULL CHECK (account IN ('nisa', 'taxable')),
  buy_price    REAL NOT NULL CHECK (buy_price > 0),
  shares       INTEGER NOT NULL CHECK (shares > 0),
  bought_on    TEXT NOT NULL,
  peak_price   REAL NOT NULL,
  last_verdict TEXT CHECK (last_verdict IN ('BUY', 'WAIT', 'AVOID')),
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  closed_on    TEXT,
  notes        TEXT
);

CREATE TABLE IF NOT EXISTS position_sales (
  id          INTEGER PRIMARY KEY,
  position_id INTEGER NOT NULL REFERENCES positions (id),
  sold_on     TEXT NOT NULL,
  shares      INTEGER NOT NULL CHECK (shares > 0),
  price       REAL NOT NULL CHECK (price > 0)
);

CREATE TABLE IF NOT EXISTS user_rules (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  stop_loss_pct     REAL NOT NULL,
  trailing_stop_pct REAL NOT NULL,
  take_profit_json  TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  risk_per_trade_pct REAL NOT NULL DEFAULT 0.01,
  max_stock_pct      REAL NOT NULL DEFAULT 0.2,
  max_sector_pct     REAL NOT NULL DEFAULT 0.3,
  cash_jpy           REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS alerts (
  id           INTEGER PRIMARY KEY,
  position_id  INTEGER NOT NULL REFERENCES positions (id),
  verdict_id   INTEGER REFERENCES verdicts (id),
  type         TEXT NOT NULL CHECK (type IN ('stop-loss', 'take-profit-1', 'take-profit-2', 'trailing-stop', 'verdict-change')),
  details_json TEXT NOT NULL,
  triggered_at TEXT NOT NULL,
  read_at      TEXT
);

CREATE TABLE IF NOT EXISTS daily_checks (
  id                INTEGER PRIMARY KEY,
  checked_at        TEXT NOT NULL,
  trigger           TEXT NOT NULL CHECK (trigger IN ('auto', 'manual')),
  positions_checked INTEGER NOT NULL,
  alerts            INTEGER NOT NULL,
  no_price_json     TEXT NOT NULL
);

-- TOPIX track record (ENGINE_SPEC §10.5, CALCULATIONS §12)
CREATE TABLE IF NOT EXISTS track_cohorts (
  id                INTEGER PRIMARY KEY,
  month             TEXT NOT NULL,
  run_at            TEXT NOT NULL,
  engine_version_id INTEGER REFERENCES engine_versions (id),
  pilot             INTEGER NOT NULL DEFAULT 0,
  universe_json     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS track_members (
  id           INTEGER PRIMARY KEY,
  cohort_id    INTEGER NOT NULL REFERENCES track_cohorts (id),
  ticker       TEXT NOT NULL,
  verdict_id   INTEGER REFERENCES verdicts (id),
  signal_price REAL NOT NULL
);

-- EDINET (official Japanese filings, CALCULATIONS §2.3): daily document lists and figures read from annual reports
CREATE TABLE IF NOT EXISTS edinet_days (
  file_date  TEXT PRIMARY KEY,
  fetched_at TEXT NOT NULL,
  documents  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS edinet_documents (
  doc_id            TEXT PRIMARY KEY,
  sec_code          TEXT NOT NULL,
  edinet_code       TEXT,
  filer_name        TEXT,
  doc_type          TEXT NOT NULL,
  period_start      TEXT,
  period_end        TEXT,
  submitted_at      TEXT,
  withdrawal_status TEXT NOT NULL,
  csv_flag          INTEGER NOT NULL,
  file_date         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS edinet_figures (
  doc_id       TEXT PRIMARY KEY REFERENCES edinet_documents (doc_id),
  figures_json TEXT NOT NULL,
  fetched_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sec_companies (
  ticker     TEXT PRIMARY KEY,
  cik        INTEGER,
  fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sec_figures (
  cik          INTEGER PRIMARY KEY,
  accession    TEXT,
  period_end   TEXT,
  figures_json TEXT,
  fetched_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS edinet_by_company ON edinet_documents (sec_code, doc_type, period_end);
CREATE INDEX IF NOT EXISTS verdicts_by_ticker ON verdicts (ticker, created_at);
CREATE INDEX IF NOT EXISTS verdicts_by_date ON verdicts (created_at, recommendation);
CREATE INDEX IF NOT EXISTS research_by_ticker ON company_research (ticker, researched_at);
CREATE INDEX IF NOT EXISTS api_usage_by_time ON api_usage (at);
CREATE INDEX IF NOT EXISTS positions_by_status ON positions (status, ticker);
CREATE INDEX IF NOT EXISTS sales_by_position ON position_sales (position_id);
CREATE INDEX IF NOT EXISTS alerts_by_time ON alerts (triggered_at);
CREATE INDEX IF NOT EXISTS checks_by_time ON daily_checks (checked_at);
CREATE UNIQUE INDEX IF NOT EXISTS one_cohort_per_month ON track_cohorts (month) WHERE pilot = 0;
CREATE INDEX IF NOT EXISTS members_by_cohort ON track_members (cohort_id);
CREATE UNIQUE INDEX IF NOT EXISTS alerts_once_per_position ON alerts (position_id, type) WHERE type <> 'verdict-change';

CREATE TRIGGER IF NOT EXISTS verdicts_append_only_update BEFORE UPDATE ON verdicts
BEGIN SELECT RAISE(ABORT, 'verdicts are append-only'); END;
CREATE TRIGGER IF NOT EXISTS verdicts_append_only_delete BEFORE DELETE ON verdicts
BEGIN SELECT RAISE(ABORT, 'verdicts are append-only'); END;
`;

/**
 * Columns added after a table was first created. CREATE TABLE IF NOT EXISTS
 * leaves an existing table alone, so these are added on open when missing.
 */
export const ADDED_COLUMNS: readonly { table: string; column: string; definition: string }[] = [
  { table: 'user_rules', column: 'risk_per_trade_pct', definition: 'REAL NOT NULL DEFAULT 0.01' },
  { table: 'user_rules', column: 'max_stock_pct', definition: 'REAL NOT NULL DEFAULT 0.2' },
  { table: 'user_rules', column: 'max_sector_pct', definition: 'REAL NOT NULL DEFAULT 0.3' },
  { table: 'user_rules', column: 'cash_jpy', definition: 'REAL NOT NULL DEFAULT 0' },
];

/** Minimal handle so this file needs no database import. */
interface Exec {
  exec(sql: string): void;
  prepare(sql: string): { all(): unknown[] };
}

export function addMissingColumns(db: Exec): void {
  for (const c of ADDED_COLUMNS) {
    const cols = db.prepare(`PRAGMA table_info(${c.table})`).all() as { name: string }[];
    if (!cols.some((x) => x.name === c.column)) {
      db.exec(`ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.definition}`);
    }
  }
}
