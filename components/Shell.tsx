import { publicDemo } from "@/lib/demo";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { fmt } from "@/lib/config";
import { getSummary, unreadCount } from "@/lib/data";
import CopilotPanel from "./CopilotPanel";
import { HeaderTitle, SideNav } from "./ShellClient";
import { ThemeSelect } from "@/lib/theme";
import { logout, resetPublicDemo } from "@/app/actions";

/** Portal frame: sidebar, header (points, tier, notifications, theme, Copilot) and the Copilot panel. */
export default async function Shell({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [{ balances, tier }, unread] = await Promise.all([getSummary(user), unreadCount(user.id)]);
  return (
    <div className="grid min-h-screen md:grid-cols-[230px_1fr]">
      <SideNav isAdmin={user.role === "admin"} spendable={balances.spendable} tier={tier.name} />
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-end gap-2.5 border-b border-line bg-surface px-4 py-2.5 md:px-7">
          <HeaderTitle />
          <span className="pts">{fmt(balances.spendable)} pts · {tier.name}</span>
          <a className="btn no-underline" href="/profile#notifications" aria-label={`Notifications, ${unread} unread`} style={{ color: "inherit" }}>
            🔔 {unread}
          </a>
          <ThemeSelect key={user.theme} value={user.theme} />
          {publicDemo() ? <><span className="tag demo">Public demo · simulated data and tiers</span><form action={resetPublicDemo}><button className="btn">Reset demo</button></form></> : <form action={logout}><button className="btn">Sign out</button></form>}
        </header>
        <main className="w-full max-w-[1100px] p-4 md:p-7">{children}</main>
      </div>
      <CopilotPanel demo={publicDemo()} />
    </div>
  );
}
