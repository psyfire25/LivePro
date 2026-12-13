"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { WorkspaceRole } from "@livepro/core";
import { hasMinRole } from "@livepro/core";
import { RequireModule } from "@/components/require-module";
import { useWorkspace } from "@/components/workspace-context";
import { TradersProvider } from "@/modules/traders/context";

const TABS: { path: string; label: string; min: WorkspaceRole }[] = [
  { path: "", label: "Till", min: "STAFF" },
  { path: "/kitchen", label: "Kitchen", min: "STAFF" },
  { path: "/stock", label: "Stock", min: "STAFF" },
  { path: "/menu", label: "Menu", min: "MANAGER" },
  { path: "/reports", label: "Reports", min: "MANAGER" },
];

export default function TradersLayout({ children }: { children: React.ReactNode }) {
  const ws = useWorkspace();
  const pathname = usePathname();
  const base = `/w/${ws.id}/traders`;
  return (
    <RequireModule module="TRADERS">
      <TradersProvider>
        <nav aria-label="Traders" className="mb-6 flex gap-1 overflow-x-auto border-b border-[var(--lp-border)]">
          {TABS.filter((tab) => hasMinRole(ws.role, tab.min)).map((tab) => {
            const href = base + tab.path;
            const active = tab.path ? pathname.startsWith(href) : pathname === base;
            return (
              <Link
                key={tab.label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${active ? "border-[var(--lp-fg)]" : "border-transparent opacity-60 hover:opacity-100"}`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
        {children}
      </TradersProvider>
    </RequireModule>
  );
}
