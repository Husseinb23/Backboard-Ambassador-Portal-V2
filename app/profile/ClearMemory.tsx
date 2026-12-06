"use client";

import { useState } from "react";
import { useUI } from "@/lib/store";

export default function ClearMemory() {
  const { toast } = useUI();
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn mt-2" disabled={busy} onClick={async () => {
      if (!confirm("Clear everything Copilot remembers about you? This can't be undone.")) return;
      setBusy(true);
      try {
        const r = await fetch("/api/copilot?scope=memory", { method: "DELETE" });
        const j = (await r.json().catch(() => ({}))) as { message?: string; error?: string };
        toast(r.ok ? j.message ?? "Memory cleared." : `Could not clear memory: ${j.error ?? r.status}`);
      } finally {
        setBusy(false);
      }
    }}>
      Clear my Copilot memory
    </button>
  );
}
