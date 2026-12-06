import { publicDemo } from "@/lib/demo";
import { demoCopilot } from "@/lib/demo-copilot";
import { NextResponse, type NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { BASE_PROMPT, BackboardError, createAssistant, rateLimited, resetMemories, sendMessage } from "@/lib/backboard";
import { getActivities, getSummary } from "@/lib/data";
import { one, q } from "@/lib/db";

/* /api/copilot — the only path from the browser to Backboard.
   GET    -> this user's stored conversation
   POST   -> { message, page } send a message; reply comes from the Backboard API
   DELETE -> ?scope=thread starts a new conversation, ?scope=memory clears memory
   The Copilot has no tools and the server never acts on its output, so it cannot
   award points, approve anything or redeem rewards. */

export const dynamic = "force-dynamic";

const err = (message: string, status: number) => NextResponse.json({ error: message }, { status });

export async function GET() {
  if (publicDemo()) return NextResponse.json({messages:[]});
  const user = await getUser();
  if (!user) return err("Sign in first.", 401);
  const messages = await q<{ role: string; content: string }>(
    "SELECT role, content FROM (SELECT id, role, content FROM copilot_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 40) t ORDER BY id",
    [user.id]
  );
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  if (publicDemo()) return demoCopilot(req);
  const user = await getUser();
  if (!user) return err("Sign in first.", 401);
  const body = (await req.json().catch(() => null)) as { message?: unknown; page?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 2000) : "";
  const page = typeof body?.page === "string" ? body.page.slice(0, 40) : "";
  if (!message) return err("Message is empty.", 400);
  if (rateLimited(user.id)) return err("Rate limit reached. Try again in a minute.", 429);

  try {
    const ids = await one<{ bb_assistant_id: string | null; bb_thread_id: string | null }>(
      "SELECT bb_assistant_id, bb_thread_id FROM users WHERE id = $1", [user.id]
    );
    let assistantId = ids?.bb_assistant_id ?? null;
    if (!assistantId) {
      assistantId = await createAssistant(user.id);
      // Only set if still empty, so two parallel first messages can't create two owners.
      const saved = await one<{ bb_assistant_id: string }>(
        "UPDATE users SET bb_assistant_id = COALESCE(bb_assistant_id, $2) WHERE id = $1 RETURNING bb_assistant_id",
        [user.id, assistantId]
      );
      assistantId = saved!.bb_assistant_id;
    }

    // Authoritative context from the database (never from the browser).
    const [s, activities] = await Promise.all([getSummary(user), getActivities()]);
    const context = {
      ambassador: user.name,
      page,
      tier: s.tier.name,
      next_tier: s.nextTier ? { name: s.nextTier.name, min_points: s.nextTier.min_points ?? "not configured" } : null,
      lifetime_approved_points: s.balances.lifetime,
      spendable_points: s.balances.spendable,
      held_points: s.balances.held,
      reward_goal: s.goal ? { title: s.goal.title, cost: s.goal.cost } : null,
      rewards: s.rewards.map((r) => ({ title: r.title, cost: r.cost, tier: s.tiers.find((t) => t.rank === r.tier_rank)?.name })),
      activities: activities.map((a) => ({ title: a.title, points: a.points ?? "set by admin", requirement: a.description })),
    };

    const res = await sendMessage({
      assistantId,
      threadId: ids?.bb_thread_id ?? null,
      content: message,
      systemPrompt: `${BASE_PROMPT}\n\nPortal context (from the portal database):\n${JSON.stringify(context)}`,
      memory: user.ai_memory,
    });

    await q("UPDATE users SET bb_thread_id = $2 WHERE id = $1", [user.id, res.thread_id]);
    await q("INSERT INTO copilot_messages (user_id, role, content) VALUES ($1,'user',$2), ($1,'assistant',$3)", [user.id, message, res.content]);
    return NextResponse.json({ reply: res.content });
  } catch (e) {
    if (e instanceof BackboardError) return err(e.message, e.status >= 400 && e.status < 600 ? e.status : 502);
    console.error("copilot", e);
    return err("Copilot failed on the server.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  if (publicDemo()) return NextResponse.json({ok:true,message:"Public demo does not store AI memory."});
  const user = await getUser();
  if (!user) return err("Sign in first.", 401);
  const scope = req.nextUrl.searchParams.get("scope");
  if (scope === "thread") {
    await q("UPDATE users SET bb_thread_id = NULL WHERE id = $1", [user.id]);
    await q("DELETE FROM copilot_messages WHERE user_id = $1", [user.id]);
    return NextResponse.json({ ok: true });
  }
  if (scope === "memory") {
    const ids = await one<{ bb_assistant_id: string | null }>("SELECT bb_assistant_id FROM users WHERE id = $1", [user.id]);
    if (!ids?.bb_assistant_id) return NextResponse.json({ ok: true, message: "No memory stored yet." });
    try {
      await resetMemories(ids.bb_assistant_id);
      return NextResponse.json({ ok: true, message: "Copilot memory cleared." });
    } catch (e) {
      const m = e instanceof BackboardError ? e.message : "Could not clear memory.";
      return err(m, 502);
    }
  }
  return err("Unknown scope.", 400);
}
