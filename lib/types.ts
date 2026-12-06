export type Theme = "why" | "academy" | "frontier";
export type Role = "admin" | "ambassador";

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  university: string;
  bio: string;
  links: { label: string; url: string }[];
  referral_code: string | null;
  theme: Theme;
  goal_reward_id: string | null;
  notify_delivery: "realtime" | "daily" | "weekly";
  notify_competitive: boolean;
  ai_memory: boolean;
  is_demo: boolean;
}

export interface Tier { rank: number; name: string; min_points: number | null }

export interface Activity {
  id: string;
  category: string;
  title: string;
  description: string;
  points: number | null;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  points: number;
  due_date: string | null;
  effort: string;
  reopened: boolean;
  active: boolean;
}

export interface Reward {
  id: string;
  title: string;
  cost: number;
  tier_rank: number;
  limit_note: string;
  active: boolean;
}

export type Status = "pending" | "approved" | "rejected";

export interface Submission {
  id: number;
  user_id: number;
  activity_id: string | null;
  challenge_id: string | null;
  title: string;
  proof_url: string;
  notes: string;
  suggested_points: number | null;
  status: Status;
  awarded_points: number | null;
  reviewer_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface Balances {
  lifetime: number;   // sum of approved awards; drives tier + leaderboard
  spendable: number;  // awards - holds + refunds
  held: number;       // orders awaiting approval
  redeemed: number;   // approved orders
  pending: number;    // suggested points awaiting review (known values only)
}

export interface EventRow {
  id: number;
  title: string;
  event_date: string;
  location: string;
  description: string;
  status: Status;
  is_demo: boolean;
  created_by: number | null;
  going: boolean;
  rsvp_count: number;
}

export interface Result { ok: boolean; message: string }
