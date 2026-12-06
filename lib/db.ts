import "server-only";
import { Pool, types, type PoolClient } from "pg";

// Return DATE as 'YYYY-MM-DD' and TIMESTAMPTZ as ISO strings so rows serialize
// cleanly to client components. (Aggregates are cast to ::int in SQL.)
const parseTs = types.getTypeParser(1184);
types.setTypeParser(1082, (v: string) => v);
types.setTypeParser(1184, (v: string) => (parseTs(v) as Date).toISOString());

const g = globalThis as unknown as { __pgPool?: Pool };

// One pool per server process (survives Next.js hot reloads in dev).
export const pool: Pool =
  g.__pgPool ??
  (g.__pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  }));

export type Db = Pool | PoolClient;

// Row types are declared by the caller (plain interfaces, no index signature needed).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function q<T = any>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function one<T = any>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T | null> {
  return ((await db.query(sql, params)).rows[0] as T | undefined) ?? null;
}

/** Run fn inside a transaction; rolls back on any thrown error. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
