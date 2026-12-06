"use client";

import { useEffect, useState } from "react";
import { setTheme } from "@/app/actions";
import { THEMES, THEME_IDS } from "./config";
import { useUI } from "./store";
import type { Theme } from "./types";

/** Header theme picker. Applies instantly, then persists to the user's account. */
export function ThemeSelect({ value }: { value: Theme }) {
  const { toast } = useUI();
  return (
    <select aria-label="Theme" className="field" style={{ width: "auto" }} defaultValue={value}
      onChange={async (e) => {
        const theme = e.target.value as Theme;
        document.documentElement.dataset.theme = theme;
        const fd = new FormData();
        fd.set("theme", theme);
        const r = await setTheme(fd);
        if (!r.ok) toast(r.message);
      }}>
      {THEME_IDS.map((k) => <option key={k} value={k}>{THEMES[k].name}</option>)}
    </select>
  );
}

/** Rotating editorial headline, one line every 5 seconds. */
export function RotatingLine({ theme }: { theme: Theme }) {
  const lines = THEMES[theme].lines;
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    const t = setInterval(() => setI((n) => (n + 1) % lines.length), 5000);
    return () => clearInterval(t);
  }, [lines]);
  return <div className="hl mt-3.5" aria-live="off">{lines[i]}</div>;
}
