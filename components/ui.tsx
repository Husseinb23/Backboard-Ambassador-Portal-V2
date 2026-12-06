"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { burst, useUI } from "@/lib/store";
import type { Result } from "@/lib/types";

type Action = (fd: FormData) => Promise<Result>;

export function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="bar" role="progressbar" aria-valuenow={Math.min(value, max)} aria-valuemin={0} aria-valuemax={max}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Demo() {
  return <span className="tag demo" title="Fictional demonstration data">Demo</span>;
}

const ModalCtx = createContext<(() => void) | null>(null);

/** Form bound to a server action: shows errors inline, toasts on success. */
export function ActionForm({ action, children, className, confetti, reset = true }: {
  action: Action; children: ReactNode; className?: string; confetti?: boolean; reset?: boolean;
}) {
  const { toast } = useUI();
  const close = useContext(ModalCtx);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className={className} onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      // Include the clicked button (e.g. name="decision" value="approve").
      const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
      setBusy(true);
      setErr("");
      try {
        const r = await action(fd);
        if (!r.ok) return setErr(r.message);
        toast(r.message);
        if (confetti) burst();
        if (reset) form.reset();
        close?.();
      } catch {
        setErr("Something went wrong. Check your connection and try again.");
      } finally {
        setBusy(false);
      }
    }}>
      <fieldset disabled={busy} className="contents">{children}</fieldset>
      {err && <div className="err mt-2" role="alert">{err}</div>}
    </form>
  );
}

/** One-click server action with hidden fields. */
export function ActionButton({ action, fields, children, className = "btn", disabled, confetti }: {
  action: Action; fields: Record<string, string | number>; children: ReactNode; className?: string; disabled?: boolean; confetti?: boolean;
}) {
  const { toast } = useUI();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={className} disabled={disabled || busy} onClick={async () => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.set(k, String(v));
      setBusy(true);
      try {
        const r = await action(fd);
        toast(r.message);
        if (r.ok && confetti) burst();
      } catch {
        toast("Something went wrong. Try again.");
      } finally {
        setBusy(false);
      }
    }}>
      {children}
    </button>
  );
}

/** Opens the Copilot with a prepared question. */
export function AskButton({ q, children, className = "btn" }: { q: string; children: ReactNode; className?: string }) {
  const { ask } = useUI();
  return <button type="button" className={className} onClick={() => ask(q)}>{children}</button>;
}

/** Native <dialog> with a trigger. ActionForms inside close it on success. */
export function Modal({ label, title, children, triggerClass = "btn pri" }: {
  label: ReactNode; title: string; children: ReactNode; triggerClass?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog ref={ref} aria-label={title}>
        <div className="flex items-center justify-between gap-2">
          <h3>{title}</h3>
          <button type="button" className="btn" onClick={close} aria-label="Close">✕</button>
        </div>
        <ModalCtx.Provider value={close}>{children}</ModalCtx.Provider>
      </dialog>
    </>
  );
}
