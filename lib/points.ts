import "server-only";
import { publicDemo, demoBalances, demoTiers } from "./demo";
import { one, q, type Db, pool } from "./db";
import type { Balances, Tier } from "./types";

/* The points ledger. Every balance is derived from ledger rows; nothing stores
   a running total that could drift. See db/schema.sql for the row kinds. */

export async function getBalances(userId: number, db: Db = pool): Promise<Balances> {
  if (publicDemo()) return demoBalances();
  const r = await one<Balances>(
    `SELECT
       COALESCE((SELECT sum(amount) FROM ledger WHERE user_id = $1 AND kind = 'award'), 0)::int AS lifetime,
       COALESCE((SELECT sum(amount) FROM ledger WHERE user_id = $1), 0)::int AS spendable,
       COALESCE((SELECT sum(cost) FROM orders WHERE user_id = $1 AND status = 'held'), 0)::int AS held,
       COALESCE((SELECT sum(cost) FROM orders WHERE user_id = $1 AND status = 'approved'), 0)::int AS redeemed,
       COALESCE((SELECT sum(suggested_points) FROM submissions WHERE user_id = $1 AND status = 'pending'), 0)::int AS pending`,
    [userId],
    db
  );
  return r!;
}

/** Inserts a ledger row once. Returns false if that row already exists. */
export async function post(
  db: Db,
  e: { userId: number; amount: number; kind: "award" | "hold" | "refund"; sourceType: "submission" | "referral" | "order"; sourceId: number; note: string; by?: number }
): Promise<boolean> {
  const rows = await q(
    `INSERT INTO ledger (user_id, amount, kind, source_type, source_id, note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (kind, source_type, source_id) DO NOTHING RETURNING id`,
    [e.userId, e.amount, e.kind, e.sourceType, e.sourceId, e.note, e.by ?? null],
    db
  );
  return rows.length > 0;
}

export async function getTiers(db: Db = pool): Promise<Tier[]> {
  if (publicDemo()) return demoTiers;
  return q<Tier>("SELECT rank, name, min_points FROM tiers ORDER BY rank", [], db);
}

/** Highest configured tier reached. Unconfigured thresholds (NULL) never unlock. */
export function tierFor(lifetime: number, tiers: Tier[]): { current: Tier; next: Tier | null } {
  let current = tiers[0];
  for (const t of tiers) {
    if (t.min_points === null) break;
    if (lifetime >= t.min_points) current = t;
  }
  const next = tiers.find((t) => t.rank === current.rank + 1) ?? null;
  return { current, next };
}
