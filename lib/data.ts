import "server-only";
import { publicDemo, demoState, demoActivities, demoRewards, demoChallenges, demoResources, demoPeople } from "./demo";
import { one, q } from "./db";
import { getBalances, getTiers, tierFor } from "./points";
import type { Activity, Challenge, EventRow, Reward, Submission, User } from "./types";

/* Read-side queries used by pages. Mutations live in app/actions.ts and app/admin/actions.ts. */

const SUB_SELECT = `SELECT s.id, s.user_id, s.activity_id, s.challenge_id, COALESCE(a.title, c.title) AS title,
  s.proof_url, s.notes, s.suggested_points, s.status, s.awarded_points, s.reviewer_note, s.created_at, s.reviewed_at
  FROM submissions s LEFT JOIN activity_types a ON a.id = s.activity_id LEFT JOIN challenges c ON c.id = s.challenge_id`;

export const getActivities = () =>
  publicDemo() ? Promise.resolve(demoActivities) :
  q<Activity>("SELECT id, category, title, description, points FROM activity_types ORDER BY sort");

export const getSubmissions = (userId: number) =>
  publicDemo() ? Promise.resolve(demoState().submissions) :
  q<Submission>(`${SUB_SELECT} WHERE s.user_id = $1 ORDER BY s.created_at DESC`, [userId]);

export const getRewards = () =>
  publicDemo() ? Promise.resolve(demoRewards) :
  q<Reward>("SELECT id, title, cost, tier_rank, limit_note, active FROM rewards WHERE active ORDER BY sort");

export async function getChallenges(userId: number) {
  if (publicDemo()) return demoChallenges.map(c=>({...c,my_status:demoState().submissions.find(s=>s.challenge_id===c.id)?.status??null}));
  return q<Challenge & { my_status: string | null }>(
    `SELECT c.id, c.title, c.description, c.points, c.due_date, c.effort, c.reopened, c.active,
       (SELECT s.status FROM submissions s WHERE s.challenge_id = c.id AND s.user_id = $1
        ORDER BY s.created_at DESC LIMIT 1) AS my_status
     FROM challenges c WHERE c.active ORDER BY c.due_date NULLS FIRST`,
    [userId]
  );
}

/** A challenge accepts submissions until its due date, unless an admin reopens it. */
export function challengeOpen(c: { due_date: string | null; reopened: boolean; active: boolean }) {
  if (!c.active) return false;
  if (!c.due_date || c.reopened) return true;
  return c.due_date >= new Date().toISOString().slice(0, 10);
}

export const getOrders = (userId: number) =>
  publicDemo() ? Promise.resolve(demoState().orders) :
  q<{ id: number; title: string; cost: number; status: string; created_at: string }>(
    `SELECT o.id, r.title, o.cost, o.status, o.created_at FROM orders o JOIN rewards r ON r.id = o.reward_id
     WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
    [userId]
  );

/** Approved events for everyone, plus the viewer's own pending/rejected ones. */
export const getEvents = (userId: number) =>
  publicDemo() ? Promise.resolve(demoState().events) :
  q<EventRow>(
    `SELECT e.id, e.title, e.event_date, e.location, e.description, e.status, e.is_demo, e.created_by,
       EXISTS (SELECT 1 FROM rsvps r WHERE r.event_id = e.id AND r.user_id = $1) AS going,
       (SELECT count(*) FROM rsvps r WHERE r.event_id = e.id)::int AS rsvp_count
     FROM events e WHERE e.status = 'approved' OR e.created_by = $1 ORDER BY e.event_date`,
    [userId]
  );

export const getReferrals = (userId: number) =>
  publicDemo() ? Promise.resolve(demoState().referrals) :
  q<{ id: number; name: string; kind: string; status: string; awarded_points: number | null; created_at: string }>(
    "SELECT id, name, kind, status, awarded_points, created_at FROM referrals WHERE user_id = $1 ORDER BY created_at DESC",
    [userId]
  );

export const getApprovedActivityIds = async (userId: number) =>
  publicDemo() ? demoState().submissions.filter(s=>s.status === "approved" && s.activity_id).map(s=>s.activity_id!) :
  (await q<{ activity_id: string }>(
    "SELECT activity_id FROM submissions WHERE user_id = $1 AND status = 'approved' AND activity_id IS NOT NULL",
    [userId]
  )).map((r) => r.activity_id);

export type Period = "week" | "month" | "all";
export interface LbRow {
  id: number; name: string; university: string; is_demo: boolean;
  points: number; rank: number; move: "up" | "down" | "same"; recent: string | null;
}

/** Ranked by approved points earned in the period, never by spendable balance. */
export async function getLeaderboard(period: Period): Promise<LbRow[]> {
  if (publicDemo()) return demoPeople.map((p,i)=>({...p,points:period === "all" ? p.points : 0,rank:i+1,is_demo:true,move:"same",recent:null}));
  const since = period === "week" ? "now() - interval '7 days'" : period === "month" ? "date_trunc('month', now())" : "'-infinity'::timestamptz";
  const rows = await q<{ id: number; name: string; university: string; is_demo: boolean; points: number; total: number; prev: number; recent: string | null }>(
    `SELECT u.id, u.name, u.university, u.is_demo,
       COALESCE(sum(l.amount) FILTER (WHERE l.kind = 'award' AND l.created_at >= ${since}), 0)::int AS points,
       COALESCE(sum(l.amount) FILTER (WHERE l.kind = 'award'), 0)::int AS total,
       COALESCE(sum(l.amount) FILTER (WHERE l.kind = 'award' AND l.created_at < now() - interval '7 days'), 0)::int AS prev,
       (SELECT '+' || s.awarded_points || ' ' || COALESCE(a.title, c.title) FROM submissions s
          LEFT JOIN activity_types a ON a.id = s.activity_id LEFT JOIN challenges c ON c.id = s.challenge_id
          WHERE s.user_id = u.id AND s.status = 'approved' ORDER BY s.reviewed_at DESC NULLS LAST LIMIT 1) AS recent
     FROM users u LEFT JOIN ledger l ON l.user_id = u.id
     WHERE u.role = 'ambassador' GROUP BY u.id ORDER BY points DESC, u.name`
  );
  // Movement: all-time rank now vs. all-time rank 7 days ago.
  const rankBy = (key: "total" | "prev") =>
    new Map([...rows].sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name)).map((r, i) => [r.id, i + 1]));
  const nowRank = rankBy("total"), prevRank = rankBy("prev");
  return rows.map((r, i) => {
    const now = nowRank.get(r.id)!, before = prevRank.get(r.id)!;
    const move: LbRow["move"] = now < before ? "up" : now > before ? "down" : "same";
    return { id: r.id, name: r.name, university: r.university, is_demo: r.is_demo, points: r.points, rank: i + 1, recent: r.recent, move };
  });
}

/** Recent approved contributions across the program. */
export const getCommunityFeed = () =>
  publicDemo() ? Promise.resolve(demoState().submissions.filter(s=>s.status === "approved").map(s=>({id:s.id,name:"Alex Morgan",is_demo:true,title:s.title,points:s.awarded_points!,reviewed_at:s.reviewed_at!}))) :
  q<{ id: number; name: string; is_demo: boolean; title: string; points: number; reviewed_at: string }>(
    `SELECT s.id, u.name, u.is_demo, COALESCE(a.title, c.title) AS title, s.awarded_points AS points, s.reviewed_at
     FROM submissions s JOIN users u ON u.id = s.user_id
     LEFT JOIN activity_types a ON a.id = s.activity_id LEFT JOIN challenges c ON c.id = s.challenge_id
     WHERE s.status = 'approved' AND s.awarded_points > 0 ORDER BY s.reviewed_at DESC NULLS LAST LIMIT 8`
  );

export async function getDirectory() {
  if (publicDemo()) return demoPeople.map(p=>({...p,bio:"Fictional demo ambassador",links:[] as {label:string;url:string}[],role:"ambassador",is_demo:true,tier:"Builder"}));
  const tiers = await getTiers();
  const rows = await q<{ id: number; name: string; university: string; bio: string; links: { label: string; url: string }[]; role: string; is_demo: boolean; lifetime: number }>(
    `SELECT u.id, u.name, u.university, u.bio, u.links, u.role, u.is_demo,
       COALESCE((SELECT sum(amount) FROM ledger l WHERE l.user_id = u.id AND l.kind = 'award'), 0)::int AS lifetime
     FROM users u ORDER BY u.name`
  );
  return rows.map(({ lifetime, ...r }) => ({ ...r, tier: tierFor(lifetime, tiers).current.name }));
}

export const getOpportunities = (userId: number) =>
  publicDemo() ? Promise.resolve([]) :
  q<{ id: number; company: string; position: string; location: string; type: string; description: string; apply_url: string; deadline: string | null; saved: boolean }>(
    `SELECT o.id, o.company, o.position, o.location, o.type, o.description, o.apply_url, o.deadline,
       EXISTS (SELECT 1 FROM saved_opportunities s WHERE s.opportunity_id = o.id AND s.user_id = $1) AS saved
     FROM opportunities o WHERE o.status = 'open' ORDER BY o.deadline NULLS LAST`,
    [userId]
  );

export const getResources = () =>
  publicDemo() ? Promise.resolve(demoResources) :
  q<{ id: number; title: string; category: string; description: string; url: string | null }>(
    "SELECT id, title, category, description, url FROM resources ORDER BY sort, id"
  );

export const getNotifications = (userId: number) =>
  publicDemo() ? Promise.resolve(demoState().notifications) :
  q<{ id: number; message: string; read: boolean; created_at: string }>(
    "SELECT id, message, read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50",
    [userId]
  );

export const unreadCount = async (userId: number) =>
  publicDemo() ? demoState().notifications.filter(n=>!n.read).length :
  (await one<{ n: number }>("SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT read", [userId]))!.n;

/** Everything the shell and dashboard need about the signed-in user. */
export async function getSummary(user: User) {
  const [balances, tiers, rewards] = await Promise.all([getBalances(user.id), getTiers(), getRewards()]);
  const { current, next } = tierFor(balances.lifetime, tiers);
  const goal = rewards.find((r) => r.id === user.goal_reward_id) ?? null;
  return { balances, tiers, tier: current, nextTier: next, goal, rewards };
}
