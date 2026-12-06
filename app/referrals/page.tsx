import Shell from "@/components/Shell";
import { ActionForm, AskButton, Demo, Modal } from "@/components/ui";
import { logReferral } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getReferrals } from "@/lib/data";
import ShareButtons from "./ShareButtons";

const TAG = { pending: ["wait", "Pending verification"], verified: ["ok", "Verified"], rejected: ["no", "Not verified"] } as const;

export default async function ReferralsPage() {
  const user = await requireUser();
  const refs = await getReferrals(user.id);
  const link = `https://app.backboard.io/signup?ref=${user.referral_code ?? ""}`;
  return (
    <Shell>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1>Referrals</h1>
        <Modal label="Log a referral" title="Log a referral">
          <p className="mu mt-2">Enterprise intros must be logged before first contact. Retroactive claims are not accepted.</p>
          <ActionForm action={logReferral}>
            <label className="lbl" htmlFor="rn">Name or company</label><input className="field" id="rn" name="name" required />
            <label className="lbl" htmlFor="rk">Type</label>
            <select className="field" id="rk" name="kind"><option>Individual signup</option><option>Enterprise intro</option></select>
            <label className="lbl flex items-center gap-2"><input type="checkbox" name="before_contact" /> For enterprise intros: I am logging this before first contact</label>
            <button className="btn pri mt-3">Log referral</button>
          </ActionForm>
        </Modal>
      </div>
      <p className="mu mt-2">Share your link and log every referral here. Admins verify each one off-platform before points land.</p>

      <section className="card my-4">
        <div className="mu">Your referral link {user.is_demo && <Demo />}</div>
        <code className="break-all">{link}</code>
        <p className="mu my-2">
          Signups through this link are attributed to you. Enterprise intros must be logged BEFORE first contact. No retroactive claims.
          Point values for referrals are set by admins when they verify them.
        </p>
        <div className="flex flex-wrap gap-2">
          <ShareButtons link={link} />
          <AskButton q="Draft a short referral message for a university student.">Draft message with AI</AskButton>
        </div>
      </section>

      <section className="grid-cards mb-4">
        <div className="card"><div className="mu">Logged</div><div className="big">{refs.length}</div></div>
        <div className="card"><div className="mu">Verified</div><div className="big">{refs.filter((r) => r.status === "verified").length}</div></div>
      </section>

      {refs.length ? refs.map((r) => (
        <div key={r.id} className="card mb-2 flex flex-wrap justify-between gap-2">
          <span>{r.name} · {r.kind} · {new Date(r.created_at).toLocaleDateString("en-US")}</span>
          <span><span className={`tag ${TAG[r.status as keyof typeof TAG][0]}`}>{TAG[r.status as keyof typeof TAG][1]}</span>
            {r.awarded_points ? <span className="pts"> +{r.awarded_points}</span> : null}</span>
        </div>
      )) : <div className="card mu">No referrals logged yet. Share your link, then log your first one.</div>}
    </Shell>
  );
}
