import Shell from "@/components/Shell";
import { ActionButton, AskButton, Bar } from "@/components/ui";
import { redeem, setGoal } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { THEMES, fmt } from "@/lib/config";
import { getOrders, getSummary } from "@/lib/data";

const ORDER = { held: ["wait", "Held, awaiting approval"], approved: ["ok", "Approved"], rejected: ["no", "Rejected, refunded"] } as const;

export default async function StorePage() {
  const user = await requireUser();
  const [{ balances: b, tier, tiers, rewards }, orders] = await Promise.all([getSummary(user), getOrders(user.id)]);
  return (
    <Shell>
      <h1>{THEMES[user.theme].st}</h1>
      <p className="my-3">Spendable <b className="pts">{fmt(b.spendable)}</b> · Held {fmt(b.held)} · Redeemed {fmt(b.redeemed)} · Tier {tier.name}</p>
      <p className="mu mb-4">Redeeming never lowers your leaderboard rank; rank uses lifetime approved points.</p>
      <div className="grid-cards">
        {rewards.map((r) => {
          const need = tiers.find((t) => t.rank === r.tier_rank)!;
          const enough = b.spendable >= r.cost, eligible = tier.rank >= r.tier_rank;
          return (
            <div key={r.id} className={`card ${user.goal_reward_id === r.id ? "sel" : ""}`}>
              <div className="mu">T{r.tier_rank + 1} · Unlocks at {need.name}</div>
              <h3 className="mt-1">{r.title}</h3>
              <div className="mu">{r.limit_note}</div>
              <div className="big mt-1.5 text-[30px]">{fmt(r.cost)}</div>
              <Bar value={b.spendable} max={r.cost} />
              <div className="mu">
                {enough ? "Enough points" : `${fmt(r.cost - b.spendable)} more points`} ·{" "}
                {eligible ? "Tier eligible" : need.min_points === null ? `Locked: ${need.name} threshold not set yet` : "Tier locked"}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <ActionButton action={setGoal} fields={{ reward_id: r.id }}>{user.goal_reward_id === r.id ? "Current goal" : "Set as goal"}</ActionButton>
                <ActionButton action={redeem} fields={{ reward_id: r.id }} className="btn pri" disabled={!enough || !eligible} confetti>Redeem</ActionButton>
                <AskButton q={`Help me unlock this reward: ${r.title} (${r.cost} points). Suggest legitimate activities.`}>Plan with AI</AskButton>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mu mt-3">More Tier 1 rewards will appear once their details are provided.</p>

      <section className="mt-7">
        <h2>My orders</h2>
        <p className="mu mb-2">Points are held while an order awaits approval; rejected orders refund automatically.</p>
        {orders.length ? orders.map((o) => (
          <div key={o.id} className="card mb-2 flex flex-wrap justify-between gap-2">
            <span>{o.title} · {fmt(o.cost)} pts · {new Date(o.created_at).toLocaleDateString("en-US")}</span>
            <span className={`tag ${ORDER[o.status as keyof typeof ORDER][0]}`}>{ORDER[o.status as keyof typeof ORDER][1]}</span>
          </div>
        )) : <div className="card mu">No orders yet. Redeem something above.</div>}
      </section>
    </Shell>
  );
}
