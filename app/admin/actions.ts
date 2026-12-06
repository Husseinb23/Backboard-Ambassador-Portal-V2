"use server";

import { revalidatePath } from "next/cache";
import type { PoolClient } from "pg";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { one, q, tx } from "@/lib/db";
import { notify } from "@/lib/notify";
import { getBalances, getTiers, post, tierFor } from "@/lib/points";
import type { Result } from "@/lib/types";

/* Admin-only actions. requireAdmin() re-checks the role on every call, and
   every decision is written to audit_log. Points only ever enter the ledger here. */

const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Result => ({ ok: false, message });
const str = (fd: FormData, k: string, max = 2000) => String(fd.get(k) ?? "").trim().slice(0, max);
const isUrl = (s: string) => /^https?:\/\/\S+\.\S+/.test(s);
const decision = (fd: FormData) => (str(fd, "decision") === "approve" ? "approve" : "reject");
const points = (fd: FormData) => {
  const raw = str(fd, "points");
  const n = Number(raw);
  return raw !== "" && Number.isInteger(n) && n >= 0 && n <= 100000 ? n : null;
};

async function audit(c: PoolClient, adminId: number, action: string, targetType: string, targetId: string | number, details: object = {}) {
  await c.query("INSERT INTO audit_log (admin_id, action, target_type, target_id, details) VALUES ($1,$2,$3,$4,$5)", [
    adminId, action, targetType, String(targetId), JSON.stringify(details),
  ]);
}

/** Awards points once (idempotent ledger key) and announces tier upgrades. */
async function award(c: PoolClient, userId: number, amount: number, sourceType: "submission" | "referral", sourceId: number, note: string, by: number) {
  if (amount <= 0) return;
  const [before, tiers] = await Promise.all([getBalances(userId, c), getTiers(c)]);
  const posted = await post(c, { userId, amount, kind: "award", sourceType, sourceId, note, by });
  if (!posted) return;
  const t0 = tierFor(before.lifetime, tiers).current, t1 = tierFor(before.lifetime + amount, tiers).current;
  if (t1.rank > t0.rank) await notify(userId, `You just unlocked ${t1.name}. Keep building.`, c);
}

const finish = (r: Result) => { if (r.ok) revalidatePath("/", "layout"); return r; };

export async function reviewSubmission(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id")), d = decision(fd), pts = points(fd), note = str(fd, "note", 500);
  if (d === "approve" && pts === null) return fail("Enter the points to award (0 or more).");
  return finish(await tx(async (c) => {
    // Conditional update: only a still-pending row can be decided, so double clicks are harmless.
    const upd = await one<{ user_id: number; activity_id: string | null; challenge_id: string | null }>(
      `UPDATE submissions SET status = $2, awarded_points = $3, reviewer_id = $4, reviewer_note = $5, reviewed_at = now()
       WHERE id = $1 AND status = 'pending' RETURNING user_id, activity_id, challenge_id`,
      [id, d === "approve" ? "approved" : "rejected", d === "approve" ? pts : null, admin.id, note], c
    );
    if (!upd) return fail("Already reviewed or not found.");
    const t = await one<{ title: string }>(
      "SELECT COALESCE((SELECT title FROM activity_types WHERE id = $1), (SELECT title FROM challenges WHERE id = $2), 'Submission') AS title",
      [upd.activity_id, upd.challenge_id], c
    );
    const s = { user_id: upd.user_id, title: t!.title };
    if (d === "approve") {
      await award(c, s.user_id, pts!, "submission", id, s.title, admin.id);
      await notify(s.user_id, `Another win on the board. "${s.title}" was approved for ${pts} points.`, c);
    } else {
      await notify(s.user_id, `"${s.title}" was not approved.${note ? ` Reviewer note: ${note}` : ""}`, c);
    }
    await audit(c, admin.id, `submission.${d}`, "submission", id, { points: pts, note });
    return ok(d === "approve" ? "Approved and points awarded." : "Rejected.");
  }));
}

export async function reviewOrder(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id")), d = decision(fd);
  return finish(await tx(async (c) => {
    const o = await one<{ user_id: number; cost: number; title: string }>(
      `UPDATE orders o SET status = $2, reviewed_at = now() FROM rewards r
       WHERE o.id = $1 AND o.status = 'held' AND r.id = o.reward_id RETURNING o.user_id, o.cost, r.title`,
      [id, d === "approve" ? "approved" : "rejected"], c
    );
    if (!o) return fail("Already reviewed or not found.");
    if (d === "reject") {
      await post(c, { userId: o.user_id, amount: o.cost, kind: "refund", sourceType: "order", sourceId: id, note: `Refund: ${o.title}`, by: admin.id });
      await notify(o.user_id, `Order for ${o.title} was not approved. ${o.cost.toLocaleString("en-US")} points refunded.`, c);
    } else {
      await notify(o.user_id, `Order approved: ${o.title}. The team will reach out to deliver it.`, c);
    }
    await audit(c, admin.id, `order.${d}`, "order", id, { cost: o.cost });
    return ok(d === "approve" ? "Order approved (points redeemed)." : "Order rejected and refunded.");
  }));
}

export async function reviewEvent(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id")), d = decision(fd);
  return finish(await tx(async (c) => {
    const e = await one<{ created_by: number | null; title: string }>(
      "UPDATE events SET status = $2 WHERE id = $1 AND status = 'pending' RETURNING created_by, title",
      [id, d === "approve" ? "approved" : "rejected"], c
    );
    if (!e) return fail("Already reviewed or not found.");
    if (e.created_by) await notify(e.created_by, d === "approve" ? `"${e.title}" is approved and on the calendar.` : `"${e.title}" was not approved.`, c);
    await audit(c, admin.id, `event.${d}`, "event", id);
    return ok(d === "approve" ? "Event approved." : "Event rejected.");
  }));
}

export async function reviewReferral(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id")), d = decision(fd), pts = points(fd);
  if (d === "approve" && pts === null) return fail("Enter the points for this referral (0 or more).");
  return finish(await tx(async (c) => {
    const r = await one<{ user_id: number; name: string }>(
      `UPDATE referrals SET status = $2, awarded_points = $3, reviewed_at = now()
       WHERE id = $1 AND status = 'pending' RETURNING user_id, name`,
      [id, d === "approve" ? "verified" : "rejected", d === "approve" ? pts : null], c
    );
    if (!r) return fail("Already reviewed or not found.");
    if (d === "approve") {
      await award(c, r.user_id, pts!, "referral", id, `Referral: ${r.name}`, admin.id);
      await notify(r.user_id, `Referral "${r.name}" verified${pts ? ` for ${pts} points` : ""}.`, c);
    } else {
      await notify(r.user_id, `Referral "${r.name}" could not be verified.`, c);
    }
    await audit(c, admin.id, `referral.${d}`, "referral", id, { points: pts });
    return ok(d === "approve" ? "Referral verified." : "Referral rejected.");
  }));
}

export async function setTierThreshold(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const rank = Number(fd.get("rank")), raw = str(fd, "min_points");
  const min = raw === "" ? null : Number(raw);
  if (min !== null && (!Number.isInteger(min) || min < 0)) return fail("Threshold must be a whole number, or blank to unset.");
  return finish(await tx(async (c) => {
    const tiers = await getTiers(c);
    const prev = tiers.find((t) => t.rank === rank - 1), next = tiers.find((t) => t.rank === rank + 1);
    if (!tiers.find((t) => t.rank === rank)) return fail("Unknown tier.");
    if (min !== null && prev?.min_points != null && min <= prev.min_points) return fail(`Must be above ${prev.name} (${prev.min_points}).`);
    if (min !== null && next?.min_points != null && min >= next.min_points) return fail(`Must be below ${next.name} (${next.min_points}).`);
    await c.query("UPDATE tiers SET min_points = $2 WHERE rank = $1", [rank, min]);
    await audit(c, admin.id, "tier.threshold", "tier", rank, { min_points: min });
    return ok("Tier threshold saved.");
  }));
}

export async function setChallengeReopened(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = str(fd, "id"), reopened = str(fd, "reopened") === "true";
  return finish(await tx(async (c) => {
    const r = await c.query("UPDATE challenges SET reopened = $2 WHERE id = $1", [id, reopened]);
    if (!r.rowCount) return fail("Challenge not found.");
    await audit(c, admin.id, reopened ? "challenge.reopen" : "challenge.close", "challenge", id);
    return ok(reopened ? "Challenge reopened." : "Challenge follows its due date again.");
  }));
}

export async function createUser(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const email = str(fd, "email", 200).toLowerCase(), name = str(fd, "name", 120), pw = String(fd.get("password") ?? "");
  const role = str(fd, "role") === "admin" ? "admin" : "ambassador";
  if (!/^\S+@\S+\.\S+$/.test(email) || !name) return fail("Name and a valid email are required.");
  if (pw.length < 10) return fail("Temporary password must be at least 10 characters.");
  return finish(await tx(async (c) => {
    if (await one("SELECT 1 FROM users WHERE email = $1", [email], c)) return fail("That email already has an account.");
    const u = await one<{ id: number }>(
      `INSERT INTO users (email, name, password_hash, role, university, referral_code)
       VALUES ($1,$2,$3,$4,$5, upper(substr(md5(random()::text), 1, 8))) RETURNING id`,
      [email, name, hashPassword(pw), role, str(fd, "university", 160)], c
    );
    await audit(c, admin.id, "user.create", "user", u!.id, { email, role });
    return ok(`Account created for ${name}.`);
  }));
}

export async function publishOpportunity(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const company = str(fd, "company", 120), position = str(fd, "position", 160), url = str(fd, "apply_url", 500);
  const deadline = str(fd, "deadline", 10);
  if (!company || !position) return fail("Company and position are required.");
  if (!isUrl(url)) return fail("Add the verified application URL (https://...).");
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return fail("Deadline must be a date.");
  return finish(await tx(async (c) => {
    const o = await one<{ id: number }>(
      `INSERT INTO opportunities (company, position, location, type, description, apply_url, deadline)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [company, position, str(fd, "location", 120), str(fd, "type", 60), str(fd, "description"), url, deadline || null], c
    );
    await audit(c, admin.id, "opportunity.publish", "opportunity", o!.id, { company, position });
    const users = await q<{ id: number }>("SELECT id FROM users WHERE role = 'ambassador'", [], c);
    for (const u of users) await notify(u.id, `New opportunity: ${position} at ${company}.`, c);
    return ok("Opportunity published.");
  }));
}

export async function closeOpportunity(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id"));
  return finish(await tx(async (c) => {
    const r = await c.query("UPDATE opportunities SET status = 'closed' WHERE id = $1 AND status = 'open'", [id]);
    if (!r.rowCount) return fail("Already closed or not found.");
    await audit(c, admin.id, "opportunity.close", "opportunity", id);
    return ok("Opportunity closed.");
  }));
}

export async function setResourceUrl(fd: FormData): Promise<Result> {
  const admin = await requireAdmin();
  const id = Number(fd.get("id")), url = str(fd, "url", 500);
  if (url && !isUrl(url)) return fail("Use a full URL (https://...), or leave blank to unset.");
  return finish(await tx(async (c) => {
    const r = await c.query("UPDATE resources SET url = $2 WHERE id = $1", [id, url || null]);
    if (!r.rowCount) return fail("Resource not found.");
    await audit(c, admin.id, "resource.url", "resource", id, { url });
    return ok("Resource link saved.");
  }));
}
