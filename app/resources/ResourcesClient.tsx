"use client";

import { useState } from "react";
import { AskButton } from "@/components/ui";

interface Res { id: number; title: string; category: string; description: string; url: string | null }

export default function ResourcesClient({ resources }: { resources: Res[] }) {
  const [query, setQuery] = useState("");
  const shown = resources.filter((r) => (r.title + " " + r.description + " " + r.category).toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <div className="my-3 flex flex-wrap gap-2">
        <input className="field" style={{ maxWidth: 320 }} placeholder="Search resources" aria-label="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <AskButton q="I have a question about Backboard. What can you tell me about its API and Studio?">Ask about Backboard</AskButton>
      </div>
      {shown.map((r) => (
        <div key={r.id} className="card mb-2">
          <span className="tag">{r.category}</span>{" "}
          {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer"><b>{r.title} ↗</b></a>
            : <><b>{r.title}</b> <span className="mu">(link set by admin)</span></>}
          <div className="mu">{r.description}</div>
        </div>
      ))}
      {!shown.length && <div className="card mu">No resources match.</div>}
    </>
  );
}
