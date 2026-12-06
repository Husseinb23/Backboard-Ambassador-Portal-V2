import "server-only";
import { publicDemo, demoState } from "./demo";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, q } from "./db";
import type { User } from "./types";

const COOKIE = "bb_session";
const SESSION_DAYS = 14;

export function hashPassword(pw: string): string {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [scheme, salt, hex] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(pw, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  await q("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1,$2,$3)", [sha(token), userId, expires]);
  cookies().set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const token = cookies().get(COOKIE)?.value;
  if (token) await q("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
  cookies().delete(COOKIE);
}

const USER_COLS = `u.id, u.email, u.name, u.role, u.university, u.bio, u.links, u.referral_code, u.theme,
  u.goal_reward_id, u.notify_delivery, u.notify_competitive, u.ai_memory, u.is_demo`;

/** Current user, or null. Always verified against the sessions table. */
// cache(): one lookup per request even when the page and the shell both ask.
export const getUser = cache(async (): Promise<User | null> => {
  if (publicDemo()) return demoState().user;
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  return one<User>(
    `SELECT ${USER_COLS} FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha(token)]
  );
});

export async function requireUser(): Promise<User> {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/dashboard");
  return u;
}
