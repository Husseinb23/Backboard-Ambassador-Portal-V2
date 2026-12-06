import Shell from "@/components/Shell";
import { ActionForm, AskButton } from "@/components/ui";
import { submitChallenge } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/config";
import { challengeOpen, getChallenges } from "@/lib/data";
import { getBalances } from "@/lib/points";

export default async function ChallengesPage() {
  const user = await requireUser();
  const [challenges, b] = await Promise.all([getChallenges(user.id), getBalances(user.id)]);
  return (
    <Shell>
      <h1>Aim high.</h1>
      <p className="mu mb-4 mt-2">Admin-published challenges with set points and claim limits. Every submission is reviewed before points land.</p>
      <div className="grid-cards">
        {challenges.map((c) => {
          const open = challengeOpen(c);
          const submitted = c.my_status === "pending" || c.my_status === "approved";
          return (
            <div key={c.id} className="card">
              <div className="flex items-start justify-between gap-2"><h3>{c.title}</h3><span className="big text-[28px]">+{c.points}</span></div>
              <p className="my-2">{c.description}</p>
              <div className="mu">Effort (estimate): {c.effort || "—"} · Balance after approval: {fmt(b.spendable + c.points)}</div>
              {c.due_date && (
                <div className={open ? "mu" : "err"}>
                  Due {new Date(c.due_date + "T00:00:00").toLocaleDateString("en-US")}
                  {!open && " · Deadline passed. Not active unless an admin reopens it."}
                  {c.reopened && " · Reopened by an admin."}
                </div>
              )}
              {submitted ? (
                <div className="mt-2 flex gap-2"><span className={`tag ${c.my_status === "approved" ? "ok" : "wait"}`}>{c.my_status === "approved" ? "Approved" : "Submitted for approval"}</span></div>
              ) : (
                <ActionForm action={submitChallenge} confetti className="mt-2">
                  <input type="hidden" name="challenge_id" value={c.id} />
                  <label className="lbl" htmlFor={`p-${c.id}`}>Proof link (optional)</label>
                  <input className="field" id={`p-${c.id}`} name="proof_url" placeholder="https://..." disabled={!open} />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <AskButton q={`Help me complete the challenge: ${c.title}`}>Get help</AskButton>
                    <button className="btn pri" disabled={!open}>Submit for approval</button>
                  </div>
                </ActionForm>
              )}
            </div>
          );
        })}
      </div>
      {!challenges.length && <div className="card mu">No active challenges right now.</div>}
    </Shell>
  );
}
