import Link from "next/link";
import Shell from "@/components/Shell";
import { AskButton, Bar, Demo } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { BADGES, THEMES, XP_PER_LEVEL, fmt } from "@/lib/config";
import { getActivities, getApprovedActivityIds, getEvents, getLeaderboard, getSummary } from "@/lib/data";
import { RotatingLine } from "@/lib/theme";

export default async function Dashboard() {
  const user = await requireUser();
  const [s, approved, lb, events, acts] = await Promise.all([
    getSummary(user), getApprovedActivityIds(user.id), getLeaderboard("all"), getEvents(user.id), getActivities(),
  ]);
  const T = THEMES[user.theme];
  const { balances: b, tier, nextTier, goal, tiers } = s;
  const me = lb.find((r) => r.id === user.id);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events.filter((e) => e.status === "approved" && e.event_date >= today).slice(0, 5);
  const goalTier = goal ? tiers.find((t) => t.rank === goal.tier_rank) : null;
  const moves = ["api-project", "webinar", "tutorial"].map((id) => acts.find((a) => a.id === id)).filter((a) => a && a.points);

  return (
    <Shell>
      <div className={`hero ${user.theme} mb-5`}>
        <h1>{T.h} {T.em && <em>{T.em}</em>}</h1>
        <p className="mt-3">{T.p}</p>
        <RotatingLine theme={user.theme} />
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href="/submit" className="btn pri no-underline">Submit work</Link>
          <AskButton q="What should I do next to reach my reward goal?" className="btn" >What should I do next?</AskButton>
        </div>
      </div>

      <section className="card mb-4 grid grid-cols-[auto_1fr] items-center gap-5">
        <div><div className="mu">Level</div><div className="lvl">{Math.floor(b.lifetime / XP_PER_LEVEL) + 1}</div></div>
        <div>
          <div className="mu">{b.lifetime % XP_PER_LEVEL}/{XP_PER_LEVEL} XP to next level (1 XP = 1 approved point; demo scale, cosmetic only)</div>
          <Bar value={b.lifetime % XP_PER_LEVEL} max={XP_PER_LEVEL} />
          <div>
            {BADGES.map((x) => {
              const on = x.test(approved, b.lifetime);
              return <span key={x.name} className={`bd ${on ? "on" : ""}`} title={x.rule}>{on ? "★ " : "🔒 "}{x.name}</span>;
            })}
          </div>
        </div>
      </section>

      <section className="grid-cards mb-7">
        <div className="card"><div className="mu">Spendable</div><div className="big">{fmt(b.spendable)}</div></div>
        <div className="card"><div className="mu">Lifetime approved</div><div className="big">{fmt(b.lifetime)}</div></div>
        <div className="card"><div className="mu">Pending (known)</div><div className="big">{fmt(b.pending)}</div><div className="mu">Admin-set awards not counted</div></div>
        <div className="card"><div className="mu">Tier / rank</div><div className="big">{tier.name}</div>
          <div className="mu">{me ? `#${me.rank} all-time` : "Admins are not ranked"} · {approved.length} approved submissions</div></div>
      </section>

      <section className="card mb-7">
        <h2>Tier progression</h2>
        <div className="flex flex-wrap gap-2.5">
          {tiers.map((t) => (
            <span key={t.rank} className={`tag ${t.rank <= tier.rank ? "ok" : ""}`}>
              {t.name} · {t.min_points === null ? "threshold not set" : fmt(t.min_points)}
            </span>
          ))}
        </div>
        {!nextTier ? <div className="mu mt-2">Top tier reached.</div>
          : nextTier.min_points === null ? <div className="mu mt-2">The {nextTier.name} threshold hasn’t been published yet. Admins configure tier thresholds.</div>
          : <><Bar value={b.lifetime} max={nextTier.min_points} /><div className="mu">{fmt(Math.max(0, nextTier.min_points - b.lifetime))} more lifetime points to {nextTier.name}.</div></>}
      </section>

      <section className="card mb-7">
        <h2>Reward goal</h2>
        {goal ? (
          <>
            <b>{goal.title}</b> — {fmt(goal.cost)} pts
            <Bar value={b.spendable} max={goal.cost} />
            <div className="mu">
              {b.spendable >= goal.cost ? "You have enough points." : `${fmt(goal.cost - b.spendable)} points to go.`}{" "}
              {tier.rank >= goal.tier_rank ? "Tier eligible." : `Requires ${goalTier?.name} tier (you are ${tier.name}).`}
            </div>
          </>
        ) : <p className="mu">No goal yet. <Link href="/store">Pick one in the Store.</Link></p>}
      </section>

      <h2>Recommended next moves</h2>
      <section className="grid-cards mb-7">
        {moves.map((a) => a && (
          <div key={a.id} className="card">
            <h3>{a.title}</h3>
            <div className="mu">{a.description}</div>
            <div className="big mt-2 text-[30px]">+{a.points}</div>
            <div className="mu">Balance after approval: {fmt(b.spendable + (a.points ?? 0))}</div>
            <Link href={`/submit?a=${a.id}`} className="btn mt-2 inline-block no-underline" style={{ color: "inherit" }}>Start</Link>
          </div>
        ))}
      </section>

      <h2>Upcoming</h2>
      <section className="card">
        {upcoming.length ? upcoming.map((e) => (
          <div key={e.id} className="flex flex-wrap justify-between gap-2.5 py-1">
            <span>{e.title} {e.is_demo && <Demo />}</span><span className="mu">{e.event_date} · {e.location}</span>
          </div>
        )) : <p className="mu">No upcoming approved events. <Link href="/calendar">Submit one.</Link></p>}
      </section>
    </Shell>
  );
}
