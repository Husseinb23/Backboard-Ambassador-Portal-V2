"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, fmt } from "@/lib/config";
import { useUI } from "@/lib/store";

const groups = (isAdmin: boolean): [string, [string, string][]][] =>
  isAdmin ? [...NAV, ["Admin", [["/admin", "Review & Rules"]]]] : NAV;

export function SideNav({ isAdmin, spendable, tier }: { isAdmin: boolean; spendable: number; tier: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="side flex flex-wrap gap-0.5 p-3 md:sticky md:top-0 md:block md:h-screen md:overflow-auto">
      <b className="hidden px-2 pb-3.5 text-xl md:block" style={{ fontFamily: "var(--hf)" }}>backboard.io</b>
      {groups(isAdmin).map(([g, items]) => (
        <div key={g} className="contents md:block">
          <small className="hidden px-2 pb-1 pt-3 text-xs opacity-55 md:block">{g}</small>
          {items.map(([href, label]) => (
            <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
      ))}
      <div className="hidden px-2 pt-6 md:block">
        <div className="text-xs opacity-55">Spendable · {tier}</div>
        <div className="text-3xl" style={{ fontFamily: "var(--hf)", fontWeight: "var(--hw)" as never }}>{fmt(spendable)}</div>
      </div>
    </nav>
  );
}

export function HeaderTitle() {
  const path = usePathname();
  const { setCopilotOpen, copilotOpen } = useUI();
  const title = [...NAV.flatMap(([, i]) => i), ["/admin", "Admin"] as [string, string]].find(([h]) => h === path)?.[1] ?? "";
  return (
    <>
      <span className="mr-auto text-lg" style={{ fontFamily: "var(--hf)", fontWeight: "var(--hw)" as never, textTransform: "var(--hc)" as never }}>{title}</span>
      <button className="btn pri" onClick={() => setCopilotOpen(!copilotOpen)}>Copilot</button>
    </>
  );
}
