"use client";

import { useRef, useState } from "react";
import { submitEvent, toggleRsvp } from "@/app/actions";
import { ActionButton, ActionForm, AskButton, Demo, Modal } from "@/components/ui";
import type { EventRow } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

function downloadIcs(e: EventRow) {
  const d = e.event_date.replace(/-/g, "");
  const esc = (s: string) => s.replace(/[,;\\]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Backboard Ambassador Portal//EN\r\nBEGIN:VEVENT\r\nUID:event-${e.id}@ambassador-portal\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z\r\nSUMMARY:${esc(e.title)}\r\nLOCATION:${esc(e.location)}\r\nDTSTART;VALUE=DATE:${d}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "event.ics";
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function CalendarClient({ events, plannerTitle }: { events: EventRow[]; plannerTitle: string }) {
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [sel, setSel] = useState<EventRow | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const y = month.getFullYear(), m = month.getMonth();
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  const current = sel ? events.find((e) => e.id === sel.id) ?? sel : null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1>Calendar</h1>
        <Modal label="Submit event" title="Submit event">
          <ActionForm action={submitEvent}>
            <label className="lbl" htmlFor="et">Title</label><input className="field" id="et" name="title" required />
            <label className="lbl" htmlFor="ed">Date</label><input className="field" id="ed" name="event_date" type="date" required />
            <label className="lbl" htmlFor="el">Location (or Online)</label><input className="field" id="el" name="location" required />
            <label className="lbl" htmlFor="eds">Description</label><textarea className="field" id="eds" name="description" rows={3} />
            <button className="btn pri mt-3">Submit for approval</button>
          </ActionForm>
        </Modal>
      </div>
      <p className="mu mt-2">Ambassador events worldwide. Yours show for everyone after admin approval.</p>
      <div className="my-3 flex items-center gap-2.5">
        <button className="btn" aria-label="Previous month" onClick={() => setMonth(new Date(y, m - 1, 1))}>‹</button>
        <b>{month.toLocaleString("en", { month: "long", year: "numeric" })}</b>
        <button className="btn" aria-label="Next month" onClick={() => setMonth(new Date(y, m + 1, 1))}>›</button>
      </div>
      <div className="cal">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <div key={i} className="h">{d}</div>)}
        {Array.from({ length: first }, (_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const key = `${y}-${pad(m + 1)}-${pad(i + 1)}`;
          return (
            <div key={key}>
              {i + 1}
              {events.filter((e) => e.event_date === key).map((e) => (
                <button key={e.id} className={`ev ${e.status !== "approved" ? "pending" : ""}`}
                  onClick={() => { setSel(e); dlg.current?.showModal(); }}>
                  {e.title}{e.status !== "approved" ? ` (${e.status})` : ""}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <dialog ref={dlg} aria-label="Event details">
        {current && (
          <>
            <h3>{current.title} {current.is_demo && <Demo />}</h3>
            <p className="my-2">{current.event_date} · {current.location}<br />Status: {current.status} · {current.rsvp_count} going</p>
            {current.description && <p className="mu">{current.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {current.status === "approved" && (
                <ActionButton action={toggleRsvp} fields={{ event_id: current.id }} className="btn pri">{current.going ? "Going ✓" : "RSVP"}</ActionButton>
              )}
              <button className="btn" onClick={() => downloadIcs(current)}>Add to calendar</button>
              <button className="btn" onClick={() => dlg.current?.close()}>Close</button>
            </div>
          </>
        )}
      </dialog>

      <section className="card mt-5">
        <h2>{plannerTitle}</h2>
        <p className="mu">Plan an event with Copilot. Plans become drafts you edit and submit; nothing publishes without admin approval.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {["Help me organize a Backboard workshop at my university", "Create a two-hour hackathon agenda", "Suggest ways to attract 20 attendees"].map((q) => (
            <AskButton key={q} q={q}>{q}</AskButton>
          ))}
        </div>
      </section>
    </>
  );
}
