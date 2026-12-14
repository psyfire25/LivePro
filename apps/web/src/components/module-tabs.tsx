"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasMinRole, type WorkspaceRole } from "@livepro/core";
import { useWorkspace } from "./workspace-context";

export type Tab = { path: string; label: string; min?: WorkspaceRole };

/** The tab row under a module, linking to its pages; tabs above your role are hidden. */
export function ModuleTabs({ module, label, tabs }: { module: string; label: string; tabs: Tab[] }) {
  const ws = useWorkspace();
  const pathname = usePathname();
  const base = `/w/${ws.id}/${module}`;
  return (
    <nav aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b border-[var(--lp-border)]">
      {tabs
        .filter((tab) => hasMinRole(ws.role, tab.min ?? "STAFF"))
        .map((tab) => {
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
  );
}
