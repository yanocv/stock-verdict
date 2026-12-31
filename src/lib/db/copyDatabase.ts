import type { Db, SqlValue } from './client';

/**
 * Tables in an order that respects the foreign keys (parents first). Every
 * table the app has; `npm run db:copy` (old SQLite file → Postgres) and
 * `npm run db:push` (local Postgres → Neon) copy them in this order.
 */
export const COPY_ORDER = [
  'users', 'sessions', 'auth_accounts', 'verifications', 'rate_limits', 'sign_in_failures', 'sign_in_locks',
  'stocks', 'engine_versions', 'verdicts', 'verdict_inputs', 'company_research', 'api_usage',
  'positions', 'position_sales', 'user_rules', 'alerts', 'daily_checks', 'track_cohorts', 'track_members',
  'edinet_days', 'edinet_documents', 'edinet_figures', 'sec_companies', 'sec_figures', 'market_values',
] as const;

/** Tables whose `id` comes from an identity sequence. */
const IDENTITY_TABLES = new Set<string>([
  'engine_versions', 'verdicts', 'company_research', 'api_usage', 'positions', 'position_sales', 'user_rules',
  'alerts', 'daily_checks', 'track_cohorts', 'track_members', 'sign_in_failures',
]);

/** Rows per INSERT: Postgres takes at most 65,535 parameters per statement. */
const BATCH_ROWS = 200;

type Row = Record<string, SqlValue>;
/** Every row of one table, or null when the source has no such table. */
type ReadTable = (table: string) => Promise<Row[] | null>;

/** The read side of `node:sqlite`'s DatabaseSync, so this file needs no SQLite import. */
export interface SqliteSource {
  prepare(sql: string): { all(...params: string[]): unknown[] };
}

export interface CopyResult {
  table: string;
  rows: number;
}

/** Row count of every table, in COPY_ORDER (also used to check a copy). */
export async function tableCounts(db: Db): Promise<CopyResult[]> {
  const out: CopyResult[] = [];
  for (const table of COPY_ORDER) {
    const rows = await db.query<{ n: unknown }>(`SELECT COUNT(*) AS n FROM ${table}`);
    out.push({ table, rows: Number(rows[0]?.n) });
  }
  return out;
}

/**
 * Copies every row into an empty Postgres database, keeping the ids (so
 * verdict, position and cohort links still match), then moves each id
 * sequence past the highest copied id. One transaction: on any error nothing
 * is copied. Refuses a target that already holds data, so it can't run twice.
 */
async function copyTables(read: ReadTable, db: Db): Promise<CopyResult[]> {
  const filled = (await tableCounts(db)).find((c) => c.rows > 0);
  if (filled) {
    throw new Error(`The target already has rows in ${filled.table}; the copy only fills an empty database`);
  }
  return db.transaction(async (tx) => {
    const results: CopyResult[] = [];
    for (const table of COPY_ORDER) {
      const rows = (await read(table)) ?? [];
      if (rows.length > 0) {
        const columns = Object.keys(rows[0]!);
        for (let i = 0; i < rows.length; i += BATCH_ROWS) {
          const batch = rows.slice(i, i + BATCH_ROWS);
          const values = batch.map((_, r) => `(${columns.map((__, c) => `$${r * columns.length + c + 1}`).join(', ')})`);
          const params = batch.flatMap((row) => columns.map((c) => row[c] ?? null));
          await tx.query(`INSERT INTO ${table} (${columns.join(', ')}) VALUES ${values.join(', ')}`, params);
        }
      }
      if (IDENTITY_TABLES.has(table)) {
        await tx.query(
          `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 0) + 1, false)`
        );
      }
      results.push({ table, rows: rows.length });
    }
    return results;
  });
}

/** `npm run db:copy`: the old SQLite file → Postgres (tables it never had are skipped). */
export function copyFromSqlite(src: SqliteSource, db: Db): Promise<CopyResult[]> {
  const tableExists = (table: string) =>
    src.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").all(table).length > 0;
  return copyTables(async (table) => (tableExists(table) ? (src.prepare(`SELECT * FROM ${table}`).all() as Row[]) : null), db);
}

/** `npm run db:push`: one Postgres (local Docker) → another (Neon), both on the current schema. */
export function copyFromPostgres(src: Db, db: Db): Promise<CopyResult[]> {
  return copyTables((table) => src.query<Row>(`SELECT * FROM ${table}`), db);
}
