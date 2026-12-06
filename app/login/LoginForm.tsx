"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { login } from "@/app/actions";

export default function LoginForm() {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="card" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setErr("");
      try {
        const r = await login(new FormData(e.currentTarget));
        if (!r.ok) return setErr(r.message);
        router.replace("/dashboard");
        router.refresh();
      } catch {
        setErr("Could not reach the server. Is the database running?");
      } finally {
        setBusy(false);
      }
    }}>
      <h2>Sign in</h2>
      <label className="lbl" htmlFor="email">Email</label>
      <input className="field" id="email" name="email" type="email" autoComplete="email" required />
      <label className="lbl" htmlFor="password">Password</label>
      <input className="field" id="password" name="password" type="password" autoComplete="current-password" required />
      {err && <div className="err mt-2" role="alert">{err}</div>}
      <button className="btn pri mt-4 w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
