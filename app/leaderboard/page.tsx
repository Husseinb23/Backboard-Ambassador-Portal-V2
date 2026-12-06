import Link from "next/link";
import Shell from "@/components/Shell";
import { Demo } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { THEMES, fmt } from "@/lib/config";
import { getCommunityFeed, getLeaderboard, type Period } from "@/lib/data";

const PERIODS: [Period, string][] = [["week", "This week"], ["month", "This month"], ["all", "All time"]];
const MOVE = { up: "▲", down: "▼", same: "–" };

export default async function LeaderboardPage({ searchParams }: { searchParams: { p?: string } }) {
  const user = await requireUser();
  const period: Period = (PERIODS.find(([p]) => p === searchParams.p)?.[0]) ?? "all";
  const [rows, feed] = await Promise.all([getLeaderboard(period), getCommunityFeed()]);
  const anyDemo = rows.some((r) => r.is_demo);
  const podium = [rows[1], rows[0], rows[2]];
  return (
    <Shell>
      <h1>{THEMES[user.theme].lb}</h1>
      <p className="mu mb-3 mt-2">
        Ranked by approved points earned in the period, not spendable balance. Redeeming never lowers your rank.
        {anyDemo && " Includes fictional demo ambassadors."}
      </p>
      <div className="tabs">
        {PERIODS.map(([p, label]) => (
          <Link key={p} href={`/leaderboard?p=${p}`} className={`btn no-underline ${p === period ? "on" : ""}`} style={{ color: p === period ? undefined : "inherit" }}>{label}</Link>
        ))}
      </div>

      {rows.length >= 3 && (
        <div className="pod mb-5">
          {podium.map((x, i) => x && (
            <div key={x.id} className={`card ${i === 1 ? "p1" : ""}`}>
              <div className="big">{x.rank}</div>
              <b>{x.name}</b> {x.is_demo && <Demo />}
              <div className="mu">{x.university}</div>
              <div>{fmt(x.points)} pts</div>
            </div>
          ))}
        </div>
      )}

      <div className="card overflow-auto">
        <table>
          <thead><tr><th>#</th><th>Ambassador</th><th>Pts</th><th>Recent</th><th>Move</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.id} style={x.id === user.id ? { background: "rgba(0,133,255,.08)" } : undefined}>
                <td>{x.rank}</td>
                <td>{x.id === user.id ? "You" : x.name} {x.is_demo && <Demo />}<div className="mu">{x.university}</div></td>
                <td>{fmt(x.points)}</td>
                <td>{x.recent ?? "—"}</td>
                <td aria-label={`Rank movement: ${x.move}`}>{MOVE[x.move]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="mu">No ambassadors yet.</p>}
      </div>

      <section className="mt-7">
        <h2>Community activity</h2>
        {feed.length ? feed.map((f) => (
          <div key={f.id} className="card mb-2 flex flex-wrap justify-between gap-2">
            <span>{f.name} earned <b className="pts">{fmt(f.points)}</b> points for {f.title.toLowerCase()} {f.is_demo && <Demo />}</span>
            <span className="mu">{f.reviewed_at ? new Date(f.reviewed_at).toLocaleDateString("en-US") : ""}</span>
          </div>
        )) : <div className="card mu">No approved contributions yet.</div>}
      </section>
    </Shell>
  );
}
