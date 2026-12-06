import Shell from "@/components/Shell";
import { ActionButton, ActionForm } from "@/components/ui";
import {
  closeOpportunity, createUser, publishOpportunity, reviewEvent, reviewOrder, reviewReferral,
  reviewSubmission, setChallengeReopened, setResourceUrl, setTierThreshold,
} from "./actions";
import { requireAdmin } from "@/lib/auth";
import { fmt } from "@/lib/config";
import { getAdminData } from "@/lib/admin-data";
import { getTiers } from "@/lib/points";

const date = (s: string) => new Date(s).toLocaleDateString("en-US");

function Decide({ points }: { points?: number | null | "required" }) {
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      {points !== undefined && (
        <label className="mu">Points
          <input className="field" name="points" type="number" min={0} step={1} style={{ width: 110 }}
            defaultValue={typeof points === "number" ? points : ""} placeholder={points === "required" ? "set value" : ""} />
        </label>
      )}
      <button className="btn pri" name="decision" value="approve">Approve</button>
      <button className="btn" name="decision" value="reject">Reject</button>
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const [d, tiers] = await Promise.all([getAdminData(), getTiers()]);
  const work = d.subs.filter((s) => s.kind === "work"), chal = d.subs.filter((s) => s.kind === "challenge");
  const S = d.stats;

  const subCard = (s: (typeof d.subs)[number]) => (
    <ActionForm key={s.id} action={reviewSubmission} className="card mb-2">
      <input type="hidden" name="id" value={s.id} />
      <div className="flex flex-wrap justify-between gap-2"><b>{s.title}</b><span className="mu">{s.user} · {date(s.created_at)}</span></div>
      <div className="mu">{s.notes || "No notes"}{s.proof_url && <> · <a href={s.proof_url} target="_blank" rel="noopener noreferrer">proof ↗</a></>}</div>
      <div className="mu">Suggested: {s.suggested_points ?? "admin sets the award"}</div>
      <input className="field mt-2" name="note" placeholder="Reviewer note (shown to the ambassador)" maxLength={500} />
      <Decide points={s.suggested_points ?? "required"} />
    </ActionForm>
  );

  return (
    <Shell>
      <h1>Admin</h1>
      <p className="mu mb-5 mt-2">Every decision is recorded in the audit log. Points only enter the ledger from these reviews.</p>

      <section className="grid-cards mb-7">
        {([["Ambassadors", S.ambassadors], ["Active (30 days)", S.active], ["Points awarded", S.awarded], ["Points redeemed", S.redeemed],
          ["Pending reviews", d.subs.length + d.orders.length + d.events.length + d.referrals.length], ["Approved events", S.events],
          ["API projects shipped", S.api_projects], ["Verified referrals", S.referrals], ["Universities", S.universities]] as [string, number][]).map(([k, v]) => (
          <div key={k} className="card"><div className="mu">{k}</div><div className="big text-[34px]">{fmt(v)}</div></div>
        ))}
      </section>

      <section className="mb-7"><h2>Work submissions ({work.length})</h2>{work.length ? work.map(subCard) : <div className="card mu">Queue is empty.</div>}</section>
      <section className="mb-7"><h2>Challenge submissions ({chal.length})</h2>{chal.length ? chal.map(subCard) : <div className="card mu">Queue is empty.</div>}</section>

      <section className="mb-7">
        <h2>Reward orders ({d.orders.length})</h2>
        <p className="mu mb-2">Points are already held. Approving redeems them; rejecting refunds them. Check limits before approving.</p>
        {d.orders.length ? d.orders.map((o) => (
          <ActionForm key={o.id} action={reviewOrder} className="card mb-2">
            <input type="hidden" name="id" value={o.id} />
            <div className="flex flex-wrap justify-between gap-2"><b>{o.title}</b><span className="mu">{o.user} · {date(o.created_at)}</span></div>
            <div className="mu">{fmt(o.cost)} pts · Limit: {o.limit_note || "—"}</div>
            <Decide />
          </ActionForm>
        )) : <div className="card mu">Queue is empty.</div>}
      </section>

      <section className="mb-7">
        <h2>Events ({d.events.length})</h2>
        {d.events.length ? d.events.map((e) => (
          <ActionForm key={e.id} action={reviewEvent} className="card mb-2">
            <input type="hidden" name="id" value={e.id} />
            <div className="flex flex-wrap justify-between gap-2"><b>{e.title}</b><span className="mu">{e.user ?? "Unknown"}</span></div>
            <div className="mu">{e.event_date} · {e.location}</div>
            {e.description && <p className="mu">{e.description}</p>}
            <Decide />
          </ActionForm>
        )) : <div className="card mu">Queue is empty.</div>}
      </section>

      <section className="mb-7">
        <h2>Referrals ({d.referrals.length})</h2>
        <p className="mu mb-2">Verify off-platform first. Referral point values aren’t published, so enter the value for each verified referral (0 is allowed).</p>
        {d.referrals.length ? d.referrals.map((r) => (
          <ActionForm key={r.id} action={reviewReferral} className="card mb-2">
            <input type="hidden" name="id" value={r.id} />
            <div className="flex flex-wrap justify-between gap-2"><b>{r.name}</b><span className="mu">{r.user} · {r.kind} · logged {date(r.created_at)}</span></div>
            <Decide points="required" />
          </ActionForm>
        )) : <div className="card mu">Queue is empty.</div>}
      </section>

      <section className="card mb-7">
        <h2>Program rules: tier thresholds</h2>
        <p className="mu mb-2">Lifetime approved points needed for each tier. Leave blank until the official value is confirmed; unset tiers stay locked.</p>
        {tiers.map((t) => (
          <ActionForm key={t.rank} action={setTierThreshold} reset={false} className="flex flex-wrap items-end gap-2 py-1">
            <input type="hidden" name="rank" value={t.rank} />
            <span className="w-24">T{t.rank + 1} {t.name}</span>
            <input className="field" name="min_points" type="number" min={0} style={{ width: 140 }} defaultValue={t.min_points ?? ""} placeholder="not set" aria-label={`${t.name} threshold`} />
            <button className="btn">Save</button>
          </ActionForm>
        ))}
      </section>

      <section className="card mb-7">
        <h2>Challenges</h2>
        {d.challenges.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
            <span>{c.title} <span className="mu">{c.due_date ? `· due ${c.due_date}` : "· no deadline"}{c.reopened ? " · reopened" : ""}</span></span>
            <ActionButton action={setChallengeReopened} fields={{ id: c.id, reopened: String(!c.reopened) }}>{c.reopened ? "Use due date" : "Reopen"}</ActionButton>
          </div>
        ))}
      </section>

      <section className="card mb-7">
        <h2>Opportunities</h2>
        {d.opps.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
            <span>{o.position} · {o.company}</span>
            <ActionButton action={closeOpportunity} fields={{ id: o.id }}>Close</ActionButton>
          </div>
        ))}
        <h3 className="mt-4">Publish a verified opportunity</h3>
        <ActionForm action={publishOpportunity} className="grid gap-x-3 md:grid-cols-2">
          <div><label className="lbl" htmlFor="oc">Company</label><input className="field" id="oc" name="company" required /></div>
          <div><label className="lbl" htmlFor="op">Position</label><input className="field" id="op" name="position" required /></div>
          <div><label className="lbl" htmlFor="ol">Location</label><input className="field" id="ol" name="location" /></div>
          <div><label className="lbl" htmlFor="ot">Type</label><input className="field" id="ot" name="type" placeholder="Co-op, Internship, Full-time…" /></div>
          <div><label className="lbl" htmlFor="ou">Official application URL</label><input className="field" id="ou" name="apply_url" placeholder="https://" required /></div>
          <div><label className="lbl" htmlFor="od">Deadline</label><input className="field" id="od" name="deadline" type="date" /></div>
          <div className="md:col-span-2"><label className="lbl" htmlFor="ods">Description</label><textarea className="field" id="ods" name="description" rows={3} /></div>
          <div><button className="btn pri mt-3">Publish</button></div>
        </ActionForm>
      </section>

      <section className="card mb-7">
        <h2>Resource links</h2>
        {d.resources.map((r) => (
          <ActionForm key={r.id} action={setResourceUrl} reset={false} className="flex flex-wrap items-end gap-2 py-1">
            <input type="hidden" name="id" value={r.id} />
            <span className="w-48">{r.title}</span>
            <input className="field" name="url" defaultValue={r.url ?? ""} placeholder="https:// (blank = not set)" style={{ maxWidth: 380 }} aria-label={`${r.title} URL`} />
            <button className="btn">Save</button>
          </ActionForm>
        ))}
      </section>

      <section className="card mb-7">
        <h2>Create an account</h2>
        <ActionForm action={createUser} className="grid gap-x-3 md:grid-cols-2">
          <div><label className="lbl" htmlFor="un">Name</label><input className="field" id="un" name="name" required /></div>
          <div><label className="lbl" htmlFor="ue">Email</label><input className="field" id="ue" name="email" type="email" required /></div>
          <div><label className="lbl" htmlFor="uu">University</label><input className="field" id="uu" name="university" /></div>
          <div><label className="lbl" htmlFor="ur">Role</label><select className="field" id="ur" name="role"><option value="ambassador">Ambassador</option><option value="admin">Admin</option></select></div>
          <div><label className="lbl" htmlFor="up">Temporary password (10+ chars)</label><input className="field" id="up" name="password" type="password" minLength={10} required /></div>
          <div><button className="btn pri mt-3">Create account</button></div>
        </ActionForm>
      </section>

      <section className="card">
        <h2>Audit log</h2>
        <div className="overflow-auto">
          <table>
            <thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
            <tbody>
              {d.audit.map((a) => (
                <tr key={a.id}><td>{new Date(a.created_at).toLocaleString("en-US")}</td><td>{a.admin ?? "—"}</td><td>{a.action}</td>
                  <td>{a.target_type} #{a.target_id}</td><td className="mu">{JSON.stringify(a.details)}</td></tr>
              ))}
            </tbody>
          </table>
          {!d.audit.length && <p className="mu">No admin actions yet.</p>}
        </div>
      </section>
    </Shell>
  );
}
