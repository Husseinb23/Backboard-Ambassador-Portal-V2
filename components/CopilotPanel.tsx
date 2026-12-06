"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUI } from "@/lib/store";

interface Msg { role: "user" | "assistant" | "error" | "info"; content: string }

const INTRO: Msg = { role: "info", content: "Hi. I’m Backboard Copilot. I can’t award points or approve anything; reviewers do that." };
const CHIPS = ["What should I do next?", "Plan my path to my reward goal"];

/** Global Copilot. Talks only to /api/copilot; replies come from the Backboard API, never from the client. */
export default function CopilotPanel({ demo = false }: { demo?: boolean }) {
  const { copilotOpen: open, setCopilotOpen, asked } = useUI();
  const path = usePathname();
  const [msgs, setMsgs] = useState<Msg[]>([INTRO]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    if (demo) { try { const saved = localStorage.getItem("bb-demo-chat"); if (saved) setMsgs(JSON.parse(saved)); } catch {} return; }
    fetch("/api/copilot")
      .then((r) => r.json())
      .then((j: { messages?: Msg[] }) => { if (j.messages?.length) setMsgs([INTRO, ...j.messages]); })
      .catch(() => {});
  }, [open, loaded, demo]);
  useEffect(() => { if (demo && loaded) { try { localStorage.setItem("bb-demo-chat", JSON.stringify(msgs.slice(-20))); } catch {} } }, [demo, loaded, msgs]);

  useEffect(() => { log.current?.scrollTo(0, 1e9); }, [msgs, open]);

  async function send(q: string) {
    if (!q.trim() || busy) return;
    setMsgs((m) => [...m, { role: "user", content: q }]);
    setBusy(true);
    try {
      const r = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, page: path }),
      });
      const j = (await r.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!r.ok || !j.reply) throw new Error(j.error || `HTTP ${r.status}`);
      setMsgs((m) => [...m, { role: "assistant", content: j.reply! }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "error", content: `Copilot error: ${(e as Error).message}. No answer was generated.` }]);
    } finally {
      setBusy(false);
    }
  }

  // Contextual "ask" buttons elsewhere in the app land here.
  const lastAsked = useRef(0);
  useEffect(() => {
    if (asked && asked.n !== lastAsked.current) {
      lastAsked.current = asked.n;
      void send(asked.q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);

  async function newChat() {
    if (demo) { setMsgs([INTRO]); return; }
    const r = await fetch("/api/copilot?scope=thread", { method: "DELETE" });
    setMsgs(r.ok ? [{ role: "info", content: "New conversation." }]
      : [...msgs, { role: "error", content: "Could not start a new conversation." }]);
  }

  return (
    <>
      <button type="button" onClick={() => setCopilotOpen(!open)} aria-expanded={open} aria-controls="copilot"
        aria-label={open ? "Close Backboard Copilot" : "Open Backboard Copilot"}
        className="fixed bottom-4 right-4 z-[25] flex h-14 w-14 items-center justify-center rounded-full border-0 text-2xl text-white shadow-lg"
        style={{ background: "var(--ac)" }}>
        {open ? "✕" : "💬"}
      </button>
      <aside id="copilot" aria-label="Backboard Copilot" hidden={!open}
        className="fixed bottom-[84px] right-4 z-20 flex max-h-[calc(100vh-120px)] w-[min(380px,calc(100vw-32px))] flex-col border bg-surface"
        style={{ borderColor: "var(--tx)", borderRadius: "var(--r)", display: open ? "flex" : "none" }}>
        <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
          <b>Backboard Copilot</b>
          <span className="flex gap-1">
            <button className="btn" onClick={newChat}>New chat</button>
            <button className="btn" onClick={() => setCopilotOpen(false)} aria-label="Close">✕</button>
          </span>
        </div>
        <div ref={log} className="min-h-[140px] flex-1 overflow-auto p-3" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i}>
              <div className={`msg ${m.role === "user" ? "u" : m.role === "error" ? "e" : ""}`}>{m.content}</div>
              {m.role === "assistant" && (
                <button className="btn mb-2 text-xs" onClick={() => navigator.clipboard?.writeText(m.content)}>Copy</button>
              )}
            </div>
          ))}
          {busy && <div className="msg mu">Thinking…</div>}
        </div>
        <div className="flex flex-wrap gap-1 px-3">
          {CHIPS.map((c) => <button key={c} className="btn text-xs" style={{ padding: "4px 8px" }} onClick={() => send(c)}>{c}</button>)}
        </div>
        <form className="flex gap-2 px-3 py-2.5" onSubmit={(e) => {
          e.preventDefault();
          const v = input.current!.value;
          input.current!.value = "";
          void send(v);
        }}>
          <input ref={input} className="field" placeholder="Ask about your journey" aria-label="Message" maxLength={2000} />
          <button className="btn pri" disabled={busy}>Send</button>
        </form>
      </aside>
    </>
  );
}
