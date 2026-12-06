"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/* Client UI store: toasts, confetti and the Copilot panel. Server data never
   lives here; it comes from the database through server components. */

interface UI {
  toast: (m: string) => void;
  copilotOpen: boolean;
  setCopilotOpen: (v: boolean) => void;
  ask: (q: string) => void;
  asked: { q: string; n: number } | null;
}

const Ctx = createContext<UI | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [asked, setAsked] = useState<{ q: string; n: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const toast = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);

  const ask = useCallback((q: string) => {
    setCopilotOpen(true);
    setAsked((a) => ({ q, n: (a?.n ?? 0) + 1 }));
  }, []);

  return (
    <Ctx.Provider value={{ toast, copilotOpen, setCopilotOpen, ask, asked }}>
      {children}
      <div role="status" aria-live="polite"
        className="fixed bottom-6 left-1/2 z-30 -translate-x-1/2 px-4 py-2.5"
        style={{ background: "var(--tx)", color: "var(--bg)", borderRadius: "var(--r)", display: msg ? "block" : "none" }}>
        {msg}
      </div>
    </Ctx.Provider>
  );
}

export function useUI(): UI {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUI must be used inside <UIProvider>");
  return v;
}

/** Celebration confetti. Skipped when the user prefers reduced motion. */
export function burst() {
  if (typeof window === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 24; i++) {
    const s = document.createElement("span");
    s.className = "cf";
    s.textContent = ["★", "●", "◆", "✦"][i % 4];
    s.style.left = Math.random() * 100 + "vw";
    s.style.color = ["#0085FF", "#B8102E", "#D80621", "#888"][i % 4];
    s.style.animationDelay = Math.random() * 0.4 + "s";
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2200);
  }
}
