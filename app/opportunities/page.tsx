import Shell from "@/components/Shell";
import { ActionButton, AskButton } from "@/components/ui";
import { toggleSave } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getOpportunities } from "@/lib/data";

export default async function OpportunitiesPage() {
  const user = await requireUser();
  const opps = await getOpportunities(user.id);
  return (
    <Shell>
      <h1>Your next big move.</h1>
      <p className="mu mb-4 mt-2">Early access to jobs and internships for ambassadors.</p>
      {opps.length ? (
        <div className="grid-cards">
          {opps.map((o) => (
            <div key={o.id} className="card">
              <h3>{o.position}</h3>
              <div className="mu">{[o.company, o.location, o.type].filter(Boolean).join(" · ")}</div>
              {o.description && <p className="my-2">{o.description}</p>}
              {o.deadline && <div className="mu">Apply by {new Date(o.deadline + "T00:00:00").toLocaleDateString("en-US")}</div>}
              <div className="mt-2 flex flex-wrap gap-2">
                <a className="btn pri no-underline" href={o.apply_url} target="_blank" rel="noopener noreferrer">Apply ↗</a>
                <ActionButton action={toggleSave} fields={{ opportunity_id: o.id }}>{o.saved ? "Saved ✓" : "Save"}</ActionButton>
                <AskButton q={`Help me prepare for ${o.position} at ${o.company}. Only use experience I tell you I have.`}>Prepare with AI</AskButton>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <p className="mu">No open opportunities right now.</p>
          <p className="mu mt-2">The Backboard Winter 2027 co-op will be posted here by an admin once its official listing and application link are verified.</p>
        </div>
      )}
    </Shell>
  );
}
