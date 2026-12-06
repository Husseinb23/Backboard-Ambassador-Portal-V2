"use client";

import { useState } from "react";
import { Demo } from "@/components/ui";

interface Person {
  id: number; name: string; university: string; bio: string; role: string; is_demo: boolean; tier: string;
  links: { label: string; url: string }[];
}

export default function DirectoryClient({ people, me }: { people: Person[]; me: number }) {
  const [query, setQuery] = useState("");
  const shown = people.filter((p) => (p.name + " " + p.university).toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <input className="field my-3" style={{ maxWidth: 320 }} placeholder="Search name or school" aria-label="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="grid-cards">
        {shown.map((p) => (
          <div key={p.id} className="card">
            <div className="flex flex-wrap items-center gap-2">
              <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-xs">
                {p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <h3>{p.name}</h3>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.id === me && <span className="tag">You</span>}
              {p.role === "admin" && <span className="tag">Admin</span>}
              <span className="tag">{p.tier}</span>
              {p.is_demo && <Demo />}
            </div>
            <div className="mu mt-1">{p.university}</div>
            {p.bio && <p className="mt-2">{p.bio}</p>}
            <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-2 text-sm">
              {p.links.length ? p.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)
                : <span className="mu">No links shared yet</span>}
            </div>
          </div>
        ))}
      </div>
      {!shown.length && <div className="card mu">No one matches.</div>}
    </>
  );
}
