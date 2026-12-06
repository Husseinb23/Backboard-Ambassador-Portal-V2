import Shell from "@/components/Shell";
import { ActionButton, ActionForm } from "@/components/ui";
import { markNotificationsRead, setTheme, updatePrefs, updateProfile } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { THEMES, THEME_IDS, fmt } from "@/lib/config";
import { getNotifications, getSubmissions, getSummary } from "@/lib/data";
import ClearMemory from "./ClearMemory";

export default async function ProfilePage() {
  const user = await requireUser();
  const [{ balances: b, tier }, notes, subs] = await Promise.all([getSummary(user), getNotifications(user.id), getSubmissions(user.id)]);
  const count = (s: string) => subs.filter((x) => x.status === s).length;
  return (
    <Shell>
      <h1>Profile &amp; settings</h1>

      <section className="grid-cards my-5">
        <div className="card"><div className="mu">Tier</div><div className="big">{tier.name}</div></div>
        <div className="card"><div className="mu">Lifetime approved</div><div className="big">{fmt(b.lifetime)}</div></div>
        <div className="card"><div className="mu">Submissions</div><div className="big">{subs.length}</div>
          <div className="mu">{count("approved")} approved · {count("pending")} pending · {count("rejected")} rejected</div></div>
      </section>

      <section className="card mb-5">
        <h2>Theme</h2>
        <div className="grid-cards">
          {THEME_IDS.map((k) => (
            <div key={k} data-theme={k} className={`card ${user.theme === k ? "sel" : ""}`} style={{ background: "var(--bg)", color: "var(--tx)" }}>
              <div className={`hero ${k} mb-2`} style={{ padding: 14 }}><h3>{THEMES[k].h} {THEMES[k].em}</h3></div>
              <b style={{ fontFamily: "var(--hf)" }}>{THEMES[k].name}</b>
              <div className="mt-2">
                <ActionButton action={setTheme} fields={{ theme: k }} className={user.theme === k ? "btn pri" : "btn"} disabled={user.theme === k}>
                  {user.theme === k ? "Current theme" : "Use this theme"}
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card mb-5">
        <h2>Profile</h2>
        <ActionForm action={updateProfile} reset={false}>
          <label className="lbl" htmlFor="pn">Name</label><input className="field" id="pn" name="name" defaultValue={user.name} required />
          <label className="lbl" htmlFor="pu">University</label><input className="field" id="pu" name="university" defaultValue={user.university} />
          <label className="lbl" htmlFor="pb">Bio</label><textarea className="field" id="pb" name="bio" rows={3} defaultValue={user.bio} />
          <label className="lbl" htmlFor="pl">Links, one per line as <code>Label | https://url</code></label>
          <textarea className="field" id="pl" name="links" rows={3} defaultValue={user.links.map((l) => `${l.label} | ${l.url}`).join("\n")} />
          <button className="btn pri mt-3">Save profile</button>
        </ActionForm>
      </section>

      <section className="card mb-5" id="notifications">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Notifications</h2>
          <ActionButton action={markNotificationsRead} fields={{}}>Mark all read</ActionButton>
        </div>
        {notes.length ? notes.map((n) => (
          <div key={n.id} className="flex justify-between gap-2.5 border-b border-line py-1.5">
            <span>{!n.read && <b className="pts">● </b>}{n.message}</span>
            <span className="mu whitespace-nowrap">{new Date(n.created_at).toLocaleDateString("en-US")}</span>
          </div>
        )) : <p className="mu">No notifications yet.</p>}
        <ActionForm action={updatePrefs} reset={false} className="mt-3">
          <label className="lbl" htmlFor="nd">Delivery</label>
          <select className="field" id="nd" name="notify_delivery" defaultValue={user.notify_delivery} style={{ maxWidth: 260 }}>
            <option value="realtime">Real-time</option><option value="daily">Daily summary</option><option value="weekly">Weekly summary</option>
          </select>
          <label className="lbl flex items-center gap-2"><input type="checkbox" name="notify_competitive" defaultChecked={user.notify_competitive} /> Competitive notifications (rank changes)</label>
          <label className="lbl flex items-center gap-2"><input type="checkbox" name="ai_memory" defaultChecked={user.ai_memory} /> Let Copilot remember my goals and preferences across conversations</label>
          <button className="btn pri mt-2">Save settings</button>
        </ActionForm>
        <p className="mu mt-2">Delivery preferences are saved now; email digests need a mail provider (see README).</p>
      </section>

      <section className="card">
        <h2>AI memory</h2>
        <p className="mu">Copilot memory is stored by Backboard in an assistant that belongs only to you. Other ambassadors can’t read it.</p>
        <ClearMemory />
      </section>
    </Shell>
  );
}
