import "server-only";
import { one, q } from "./db";

/* Read-side queries for the admin console (callers must requireAdmin()). */

export async function getAdminData() {
  const [subs, orders, events, referrals, challenges, opps, resources, audit, stats] = await Promise.all([
    q<{ id: number; user: string; title: string; kind: string; proof_url: string; notes: string; suggested_points: number | null; created_at: string }>(
      `SELECT s.id, u.name AS user, COALESCE(a.title, c.title) AS title,
         CASE WHEN s.challenge_id IS NULL THEN 'work' ELSE 'challenge' END AS kind,
         s.proof_url, s.notes, s.suggested_points, s.created_at
       FROM submissions s JOIN users u ON u.id = s.user_id
       LEFT JOIN activity_types a ON a.id = s.activity_id LEFT JOIN challenges c ON c.id = s.challenge_id
       WHERE s.status = 'pending' ORDER BY s.created_at`
    ),
    q<{ id: number; user: string; title: string; cost: number; limit_note: string; created_at: string }>(
      `SELECT o.id, u.name AS user, r.title, o.cost, r.limit_note, o.created_at FROM orders o
       JOIN users u ON u.id = o.user_id JOIN rewards r ON r.id = o.reward_id WHERE o.status = 'held' ORDER BY o.created_at`
    ),
    q<{ id: number; title: string; event_date: string; location: string; description: string; user: string | null }>(
      `SELECT e.id, e.title, e.event_date, e.location, e.description, u.name AS user FROM events e
       LEFT JOIN users u ON u.id = e.created_by WHERE e.status = 'pending' ORDER BY e.event_date`
    ),
    q<{ id: number; user: string; name: string; kind: string; created_at: string }>(
      `SELECT r.id, u.name AS user, r.name, r.kind, r.created_at FROM referrals r
       JOIN users u ON u.id = r.user_id WHERE r.status = 'pending' ORDER BY r.created_at`
    ),
    q<{ id: string; title: string; due_date: string | null; reopened: boolean }>("SELECT id, title, due_date, reopened FROM challenges ORDER BY title"),
    q<{ id: number; company: string; position: string }>("SELECT id, company, position FROM opportunities WHERE status = 'open' ORDER BY created_at DESC"),
    q<{ id: number; title: string; url: string | null }>("SELECT id, title, url FROM resources ORDER BY sort, id"),
    q<{ id: number; admin: string | null; action: string; target_type: string; target_id: string; details: Record<string, unknown>; created_at: string }>(
      `SELECT a.id, u.name AS admin, a.action, a.target_type, a.target_id, a.details, a.created_at
       FROM audit_log a LEFT JOIN users u ON u.id = a.admin_id ORDER BY a.created_at DESC LIMIT 30`
    ),
    one<{ ambassadors: number; active: number; awarded: number; redeemed: number; events: number; api_projects: number; referrals: number; universities: number }>(
      `SELECT
         (SELECT count(*) FROM users WHERE role = 'ambassador')::int AS ambassadors,
         (SELECT count(DISTINCT user_id) FROM submissions WHERE created_at > now() - interval '30 days')::int AS active,
         (SELECT COALESCE(sum(amount), 0) FROM ledger WHERE kind = 'award')::int AS awarded,
         (SELECT COALESCE(sum(cost), 0) FROM orders WHERE status = 'approved')::int AS redeemed,
         (SELECT count(*) FROM events WHERE status = 'approved')::int AS events,
         (SELECT count(*) FROM submissions WHERE activity_id = 'api-project' AND status = 'approved')::int AS api_projects,
         (SELECT count(*) FROM referrals WHERE status = 'verified')::int AS referrals,
         (SELECT count(DISTINCT university) FROM users WHERE role = 'ambassador' AND university <> '')::int AS universities`
    ),
  ]);
  return { subs, orders, events, referrals, challenges, opps, resources, audit, stats: stats! };
}
