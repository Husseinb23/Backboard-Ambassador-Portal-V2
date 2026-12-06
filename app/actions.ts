"use server";

import { publicDemo, demoState, saveDemo, demoActivities, demoChallenges, demoRewards, demoBalances, demoTiers } from "@/lib/demo";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { endSession, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { THEME_IDS } from "@/lib/config";
import { one, q, tx } from "@/lib/db";
import { notify } from "@/lib/notify";
import { getBalances, getTiers, post, tierFor } from "@/lib/points";
import { challengeOpen } from "@/lib/data";
import type { Result, Theme } from "@/lib/types";

/* Ambassador actions. Every action re-checks the session on the server and
   validates input; none of them can award points (see app/admin/actions.ts). */

const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Result => ({ ok: false, message });
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s);
const demoDone = (s: ReturnType<typeof demoState>, m: string): Result => saveDemo(s) ? done("Demo: " + m) : fail("Demo storage is full. Reset the demo to continue.");
const done = (m: string) => { revalidatePath("/", "layout"); return ok(m); };

/* ---------- Session ---------- */

export async function login(fd: FormData): Promise<Result> {
  if (publicDemo()) { return fail("Public demo does not require login."); }
  const email = str(fd, "email", 200).toLowerCase();
  const password = String(fd.get("password") ?? "");
  const u = await one<{ id: number; password_hash: string; theme: Theme }>(
    "SELECT id, password_hash, theme FROM users WHERE email = $1", [email]
  );
  if (!u || !verifyPassword(password, u.password_hash)) return fail("Email or password is incorrect.");
  await startSession(u.id);
  cookies().set("bb-theme", u.theme, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return ok("Signed in.");
}

export async function logout(): Promise<void> {
  if (publicDemo()) redirect("/dashboard");
  await endSession();
  redirect("/login");
}

/* ---------- Preferences ---------- */

export async function setTheme(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState(); const theme=str(fd,"theme") as Theme; if(!THEME_IDS.includes(theme)) return fail("Unknown theme."); s.user.theme=theme; cookies().set("bb-theme",theme,{path:"/",maxAge:31536000,sameSite:"lax"}); return demoDone(s,"Theme saved."); }
  const u = await requireUser();
  const theme = str(fd, "theme") as Theme;
  if (!THEME_IDS.includes(theme)) return fail("Unknown theme.");
  await q("UPDATE users SET theme = $2 WHERE id = $1", [u.id, theme]);
  cookies().set("bb-theme", theme, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return done("Theme saved.");
}

export async function updateProfile(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState(); s.user.name=str(fd,"name",60)||"Alex Morgan"; s.user.university=str(fd,"university",80); s.user.bio=str(fd,"bio",120); return demoDone(s,"Profile saved locally in this browser."); }
  const u = await requireUser();
  const name = str(fd, "name", 120);
  if (!name) return fail("Name is required.");
  const links = str(fd, "links", 2000)
    .split(/\r?\n/)
    .map((l) => l.split("|").map((x) => x.trim()))
    .filter(([label, url]) => label && url);
  if (links.some(([, url]) => !isUrl(url))) return fail("Each link needs a full URL starting with https://");
  await q("UPDATE users SET name = $2, university = $3, bio = $4, links = $5 WHERE id = $1", [
    u.id, name, str(fd, "university", 160), str(fd, "bio", 1000),
    JSON.stringify(links.map(([label, url]) => ({ label, url }))),
  ]);
  return done("Profile saved.");
}

export async function updatePrefs(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState(); const d=str(fd,"notify_delivery"); if(d!=="realtime"&&d!=="daily"&&d!=="weekly") return fail("Invalid preference."); s.user.notify_delivery=d;s.user.notify_competitive=fd.get("notify_competitive")==="on";return demoDone(s,"Preferences saved. Public demo memory is disabled."); }
  const u = await requireUser();
  const delivery = str(fd, "notify_delivery");
  if (!["realtime", "daily", "weekly"].includes(delivery)) return fail("Pick a delivery option.");
  await q("UPDATE users SET notify_delivery = $2, notify_competitive = $3, ai_memory = $4 WHERE id = $1", [
    u.id, delivery, fd.get("notify_competitive") === "on", fd.get("ai_memory") === "on",
  ]);
  return done("Settings saved.");
}

export async function markNotificationsRead(): Promise<Result> {
  if (publicDemo()) { const s=demoState();s.notifications.forEach(n=>n.read=true);return demoDone(s,"All caught up."); }
  const u = await requireUser();
  await q("UPDATE notifications SET read = TRUE WHERE user_id = $1 AND NOT read", [u.id]);
  return done("All caught up.");
}

/* ---------- Submissions ---------- */

export async function submitWork(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const a=demoActivities.find(a=>a.id===str(fd,"activity_id"));const proof=str(fd,"proof_url",120);if(!a||!isUrl(proof))return fail("Choose an activity and valid proof link.");s.submissions.unshift({id:Date.now(),user_id:1,activity_id:a.id,challenge_id:null,title:a.title,proof_url:proof,notes:str(fd,"notes",100),suggested_points:a.points,status:"pending",awarded_points:null,reviewer_note:"",created_at:new Date().toISOString(),reviewed_at:null});return demoDone(s,"Sample submission saved; no real points awarded."); }
  const u = await requireUser();
  const proof = str(fd, "proof_url", 500);
  if (!isUrl(proof)) return fail("Enter a full proof link starting with https://");
  const act = await one<{ id: string; title: string; points: number | null }>(
    "SELECT id, title, points FROM activity_types WHERE id = $1", [str(fd, "activity_id")]
  );
  if (!act) return fail("Pick an activity.");
  const notes = str(fd, "notes");
  if (act.points === null && !notes) return fail("Describe the work so an admin can set the points.");
  await q("INSERT INTO submissions (user_id, activity_id, proof_url, notes, suggested_points) VALUES ($1,$2,$3,$4,$5)", [
    u.id, act.id, proof, notes, act.points,
  ]);
  await notify(u.id, `${act.title} submitted. Pending review, no points yet.`);
  return done("Submitted for review.");
}

export async function submitChallenge(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const c=demoChallenges.find(c=>c.id===str(fd,"challenge_id"));if(!c||!challengeOpen(c))return fail("Challenge closed.");if(s.submissions.some(x=>x.challenge_id===c.id))return fail("Already submitted.");s.submissions.unshift({id:Date.now(),user_id:1,activity_id:null,challenge_id:c.id,title:c.title,proof_url:str(fd,"proof_url",120),notes:str(fd,"notes",100),suggested_points:c.points,status:"pending",awarded_points:null,reviewer_note:"",created_at:new Date().toISOString(),reviewed_at:null});return demoDone(s,"Sample challenge submitted."); }
  const u = await requireUser();
  const c = await one<{ id: string; title: string; points: number; due_date: string | null; reopened: boolean; active: boolean }>(
    "SELECT id, title, points, due_date, reopened, active FROM challenges WHERE id = $1", [str(fd, "challenge_id")]
  );
  if (!c) return fail("Challenge not found.");
  if (!challengeOpen(c)) return fail("This challenge is closed. It only accepts submissions if an admin reopens it.");
  const proof = str(fd, "proof_url", 500);
  if (proof && !isUrl(proof)) return fail("Proof link must start with https://");
  const existing = await one("SELECT 1 FROM submissions WHERE user_id = $1 AND challenge_id = $2 AND status <> 'rejected'", [u.id, c.id]);
  if (existing) return fail("You already submitted this challenge.");
  await q("INSERT INTO submissions (user_id, challenge_id, proof_url, notes, suggested_points) VALUES ($1,$2,$3,$4,$5)", [
    u.id, c.id, proof, str(fd, "notes"), c.points,
  ]);
  await notify(u.id, `Challenge "${c.title}" submitted for approval. Points land after review.`);
  return done("Submitted for approval.");
}

/* ---------- Events ---------- */

export async function submitEvent(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const title=str(fd,"title",80),date=str(fd,"event_date",10),location=str(fd,"location",80);if(!title||!location||!/^\d{4}-\d{2}-\d{2}$/.test(date))return fail("Complete the event details.");s.events.push({id:Date.now(),title,event_date:date,location,description:str(fd,"description",100),status:"pending",is_demo:true,created_by:1,going:false,rsvp_count:0});return demoDone(s,"Sample event submitted."); }
  const u = await requireUser();
  const title = str(fd, "title", 160), date = str(fd, "event_date", 10), location = str(fd, "location", 160);
  if (!title || !location || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Title, date and location are required.");
  await q("INSERT INTO events (title, event_date, location, description, created_by) VALUES ($1,$2,$3,$4,$5)", [
    title, date, location, str(fd, "description"), u.id,
  ]);
  await notify(u.id, `Event "${title}" submitted. It shows on the calendar after admin approval.`);
  return done("Event submitted. It shows after admin approval.");
}

export async function toggleRsvp(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const e=s.events.find(e=>e.id===Number(fd.get("event_id"))&&e.status==="approved");if(!e)return fail("Event unavailable.");e.going=!e.going;e.rsvp_count+=e.going?1:-1;return demoDone(s,"RSVP updated."); }
  const u = await requireUser();
  const id = Number(fd.get("event_id"));
  const ev = await one("SELECT 1 FROM events WHERE id = $1 AND status = 'approved'", [id]);
  if (!ev) return fail("You can only RSVP to approved events.");
  const removed = await q("DELETE FROM rsvps WHERE event_id = $1 AND user_id = $2 RETURNING 1", [id, u.id]);
  if (removed.length) return done("RSVP removed.");
  await q("INSERT INTO rsvps (event_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [id, u.id]);
  return done("RSVP saved.");
}

/* ---------- Referrals ---------- */

export async function logReferral(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const name=str(fd,"name",80),kind=str(fd,"kind");if(!name||!["Individual signup","Enterprise intro"].includes(kind))return fail("Complete the referral.");if(kind==="Enterprise intro"&&fd.get("before_contact")!=="on")return fail("Log before contact.");s.referrals.unshift({id:Date.now(),name,kind,status:"pending",awarded_points:null,created_at:new Date().toISOString()});return demoDone(s,"Sample referral logged."); }
  const u = await requireUser();
  const name = str(fd, "name", 160), kind = str(fd, "kind");
  if (!name) return fail("Name or company is required.");
  if (!["Individual signup", "Enterprise intro"].includes(kind)) return fail("Pick a referral type.");
  if (kind === "Enterprise intro" && fd.get("before_contact") !== "on")
    return fail("Enterprise intros must be logged BEFORE first contact. Retroactive claims are not accepted.");
  await q("INSERT INTO referrals (user_id, name, kind) VALUES ($1,$2,$3)", [u.id, name, kind]);
  return done("Referral logged. An admin verifies it before any points land.");
}

/* ---------- Store ---------- */

export async function setGoal(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const r=demoRewards.find(r=>r.id===str(fd,"reward_id"));if(!r)return fail("Unknown reward.");s.user.goal_reward_id=r.id;return demoDone(s,"Reward goal set."); }
  const u = await requireUser();
  const r = await one("SELECT 1 FROM rewards WHERE id = $1 AND active", [str(fd, "reward_id")]);
  if (!r) return fail("Reward not found.");
  await q("UPDATE users SET goal_reward_id = $2 WHERE id = $1", [u.id, str(fd, "reward_id")]);
  return done("Reward goal set.");
}

/** Places an order and holds the points. Locks the user row so two clicks
    can't spend the same balance twice. */
export async function redeem(fd: FormData): Promise<Result> {
  if (publicDemo()) { const s=demoState();const r=demoRewards.find(r=>r.id===str(fd,"reward_id"));const b=demoBalances();if(!r||tierFor(b.lifetime,demoTiers).current.rank<r.tier_rank||b.spendable<r.cost)return fail("Reward not yet eligible.");s.orders.unshift({id:Date.now(),title:r.title,cost:r.cost,status:"held",created_at:new Date().toISOString()});return demoDone(s,"Simulated order placed; no real reward claimed."); }
  const u = await requireUser();
  const rewardId = str(fd, "reward_id");
  const res = await tx(async (c) => {
    await c.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [u.id]);
    const r = await one<{ id: string; title: string; cost: number; tier_rank: number }>(
      "SELECT id, title, cost, tier_rank FROM rewards WHERE id = $1 AND active", [rewardId], c
    );
    if (!r) return fail("Reward not found.");
    const [bal, tiers] = await Promise.all([getBalances(u.id, c), getTiers(c)]);
    const { current } = tierFor(bal.lifetime, tiers);
    if (current.rank < r.tier_rank) {
      const need = tiers.find((t) => t.rank === r.tier_rank)!;
      return fail(need.min_points === null
        ? `${need.name} tier threshold hasn't been set by an admin yet, so this reward is locked.`
        : `Requires ${need.name} tier (you are ${current.name}).`);
    }
    if (bal.spendable < r.cost) return fail(`You need ${r.cost - bal.spendable} more points.`);
    const order = await one<{ id: number }>(
      "INSERT INTO orders (user_id, reward_id, cost) VALUES ($1,$2,$3) RETURNING id", [u.id, r.id, r.cost], c
    );
    await post(c, { userId: u.id, amount: -r.cost, kind: "hold", sourceType: "order", sourceId: order!.id, note: `Hold for ${r.title}` });
    await notify(u.id, `Order placed: ${r.title}. ${r.cost.toLocaleString("en-US")} points held while an admin reviews it.`, c);
    return ok("Order placed. Points are held until an admin approves it.");
  });
  if (res.ok) revalidatePath("/", "layout");
  return res;
}

/* ---------- Opportunities ---------- */

export async function toggleSave(fd: FormData): Promise<Result> {
  if (publicDemo()) { return fail("No verified opportunities are listed in the demo."); }
  const u = await requireUser();
  const id = Number(fd.get("opportunity_id"));
  const removed = await q("DELETE FROM saved_opportunities WHERE user_id = $1 AND opportunity_id = $2 RETURNING 1", [u.id, id]);
  if (removed.length) return done("Removed from saved.");
  const exists = await one("SELECT 1 FROM opportunities WHERE id = $1", [id]);
  if (!exists) return fail("Opportunity not found.");
  await q("INSERT INTO saved_opportunities (user_id, opportunity_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [u.id, id]);
  return done("Saved.");
}

export async function resetPublicDemo(): Promise<void> {
  if (!publicDemo()) return;
  cookies().delete("bb-demo-state");
  cookies().delete("bb-theme");
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
