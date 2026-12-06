"use client";

import { useState } from "react";
import { submitWork } from "@/app/actions";
import { ActionForm, AskButton } from "@/components/ui";
import { CATEGORIES, fmt } from "@/lib/config";
import type { Activity, Submission } from "@/lib/types";

const STATUS = { pending: ["wait", "Under review"], approved: ["ok", "Approved"], rejected: ["no", "Rejected"] } as const;

export default function SubmitClient({ activities, submissions, spendable, initial }: {
  activities: Activity[]; submissions: Submission[]; spendable: number; initial?: string;
}) {
  const start = activities.find((a) => a.id === initial) ?? activities[0];
  const [actId, setActId] = useState(start?.id);
  const [cat, setCat] = useState(start?.category ?? "Content");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const act = activities.find((a) => a.id === actId)!;
  const list = submissions.filter((s) => (status === "all" || s.status === status) && s.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <div className="tabs" role="tablist">
        {CATEGORIES.map((c) => (
          <button key={c} role="tab" aria-selected={c === cat} className={`btn ${c === cat ? "on" : ""}`}
            onClick={() => { setCat(c); setActId(activities.find((a) => a.category === c)?.id ?? ""); }}>{c}</button>
        ))}
      </div>
      <div className="grid-cards">
        {activities.filter((a) => a.category === cat).map((a) => (
          <button key={a.id} type="button" className={`card text-left ${a.id === actId ? "sel" : ""}`} onClick={() => setActId(a.id)} aria-pressed={a.id === actId}>
            <div className="flex justify-between gap-2"><b>{a.title}</b><span className="pts">{a.points !== null ? `${a.points} pts` : "Admin"}</span></div>
            <div className="mu">{a.description}</div>
          </button>
        ))}
      </div>

      {act && (
        <ActionForm action={submitWork} confetti className="card mt-3.5">
          <input type="hidden" name="activity_id" value={act.id} />
          <label className="lbl" htmlFor="pl">Proof link (post, repo, recording, or Drive screenshot)</label>
          <input className="field" id="pl" name="proof_url" placeholder="https://..." required />
          <label className="lbl" htmlFor="nt">Notes for the reviewer</label>
          <textarea className="field" id="nt" name="notes" rows={3} placeholder="Attendance, reach, anything that speeds the review"
            required={act.points === null} />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <span>
              Suggested award <b>{act.points !== null ? `${act.points} pts` : "set by admin"}</b>. Reviewers can adjust it.
              {act.points !== null && <><br /><span className="mu">Balance after approval: {fmt(spendable + act.points)}</span></>}
            </span>
            <span className="flex gap-2">
              <AskButton q={`Help me write honest reviewer notes for: ${act.title}. Only use what I tell you I did.`}>Draft notes with AI</AskButton>
              <button className="btn pri">Submit for review</button>
            </span>
          </div>
        </ActionForm>
      )}

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2>My submissions</h2>
          <span className="flex gap-2">
            <input className="field" style={{ width: 160 }} placeholder="Search" aria-label="Search submissions" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="field" style={{ width: 130 }} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
            </select>
          </span>
        </div>
        {list.length ? list.map((s) => (
          <div key={s.id} className="card mb-2">
            <div className="flex justify-between gap-2"><b>{s.title}</b><span className={`tag ${STATUS[s.status][0]}`}>{STATUS[s.status][1]}</span></div>
            <div className="mu">
              {s.notes || "No notes"} · Submitted {new Date(s.created_at).toLocaleDateString("en-US")}
              {s.proof_url && <> · <a href={s.proof_url} target="_blank" rel="noopener noreferrer">proof</a></>}
            </div>
            <div>Suggested {s.suggested_points ?? "—"} · Awarded {s.awarded_points ?? "—"}</div>
            {s.reviewer_note && <div className="mu">Reviewer: {s.reviewer_note}</div>}
          </div>
        )) : <div className="card mu">No submissions match. Try another filter.</div>}
      </section>
    </>
  );
}
