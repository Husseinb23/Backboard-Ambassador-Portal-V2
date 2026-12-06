import "server-only";

/**
 * Server-side Backboard API client (https://docs.backboard.io).
 *
 * Isolation model: every portal user gets their OWN Backboard assistant.
 * Backboard scopes memory to the assistant, so one ambassador's memories can
 * never be retrieved in another ambassador's conversation. Each user's current
 * conversation is a thread under that assistant.
 *
 * Endpoints used:
 *   POST   /assistants                      create the per-user assistant
 *   POST   /threads/messages                send a message (memory: "Auto")
 *   DELETE /assistants/{id}/memories        clear that user's memory
 */

const API_URL = (process.env.BACKBOARD_API_URL || "https://app.backboard.io/api").replace(/\/$/, "");
const API_KEY = process.env.BACKBOARD_API_KEY || "";

export class BackboardError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export const BASE_PROMPT = `You are Backboard Copilot inside the Backboard Campus Ambassador portal.
You help ambassadors decide what to do next, plan events, draft posts and tutorials, write honest reviewer notes, plan toward rewards, draft referral messages and prepare for opportunities.

Hard rules:
- You cannot award points, approve or reject submissions, events, referrals or orders, redeem rewards, or change rankings. Human admins do that in the portal. Never claim or imply you did any of these.
- Never invent experience, attendance numbers, achievements or qualifications. Only use what the ambassador tells you and the portal context below.
- Program values that are not in the context (for example unpublished tier thresholds or referral point values) are unknown. Say so instead of guessing.
- Be concise and practical.`;

async function call<T>(path: string, init: RequestInit): Promise<T> {
  if (!API_KEY) throw new BackboardError("Copilot is not connected: BACKBOARD_API_KEY is not set on the server.", 503);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { "X-API-Key": API_KEY, "Content-Type": "application/json", ...(init.headers || {}) },
      cache: "no-store",
    });
  } catch (e) {
    throw new BackboardError(`Could not reach the Backboard API (${(e as Error).message}).`, 502);
  }
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 300);
    throw new BackboardError(`Backboard API error ${res.status}${body ? `: ${body}` : ""}`, res.status);
  }
  return (await res.json()) as T;
}

export async function createAssistant(userId: number): Promise<string> {
  const r = await call<{ assistant_id: string }>("/assistants", {
    method: "POST",
    body: JSON.stringify({ name: `ambassador-portal-user-${userId}`, system_prompt: BASE_PROMPT }),
  });
  if (!r.assistant_id) throw new BackboardError("Backboard did not return an assistant_id.");
  return r.assistant_id;
}

export interface SendResult { content: string; thread_id: string }

export async function sendMessage(opts: {
  assistantId: string;
  threadId: string | null;
  content: string;
  systemPrompt: string;
  memory: boolean;
}): Promise<SendResult> {
  const body: Record<string, unknown> = {
    content: opts.content,
    system_prompt: opts.systemPrompt,
    memory: opts.memory ? "Auto" : "off",
    stream: false,
  };
  // Continue the user's thread, or start a new one pinned to their assistant.
  if (opts.threadId) body.thread_id = opts.threadId;
  else body.assistant_id = opts.assistantId;
  if (process.env.BACKBOARD_LLM_PROVIDER) body.llm_provider = process.env.BACKBOARD_LLM_PROVIDER;
  if (process.env.BACKBOARD_MODEL_NAME) body.model_name = process.env.BACKBOARD_MODEL_NAME;

  const r = await call<{ content?: string; thread_id?: string; status?: string }>("/threads/messages", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (r.status && r.status !== "COMPLETED") throw new BackboardError(`Backboard run ended with status ${r.status}.`);
  if (!r.content || !r.thread_id) throw new BackboardError("Backboard returned an empty reply.");
  return { content: r.content, thread_id: r.thread_id };
}

export async function resetMemories(assistantId: string): Promise<void> {
  await call(`/assistants/${encodeURIComponent(assistantId)}/memories`, { method: "DELETE" });
}

/* Per-user rate limit (in-process; use a shared store if you run several instances). */
const hits = new Map<number, number[]>();
export function rateLimited(userId: number, max = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < windowMs);
  const limited = recent.length >= max;
  if (!limited) recent.push(now);
  hits.set(userId, recent);
  return limited;
}
