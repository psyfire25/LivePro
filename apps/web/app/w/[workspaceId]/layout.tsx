"use client";

import { UserButton } from "@clerk/nextjs";
import { hasMinRole } from "@livepro/core";
import { AdminShell, type NavItem } from "@repo/ui";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorNote, Loading } from "@/components/page";
import { SearchProvider, useSearch } from "@/components/search-context";
import { WorkspaceProvider } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { humanize } from "@/lib/format";
import { MODULE_ROUTES, visibleModules } from "@/lib/modules";
import { useAsync } from "@/lib/use-async";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <SearchProvider>
      <Shell>{children}</Shell>
    </SearchProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const api = useApi();
  const { setQuery } = useSearch();

  const ws = useAsync(() => api.workspaces.get(workspaceId), [api, workspaceId]);
  const all = useAsync(() => api.workspaces.list(), [api]);

  const base = `/w/${workspaceId}`;
  const nav: NavItem[] = [
    { href: base, label: "Dashboard", icon: "🏠", active: pathname === base },
    ...(ws.data ? visibleModules(ws.data.modules, ws.data.role) : []).flatMap((m) => {
      const r = MODULE_ROUTES[m];
      if (!r) return [];
      const href = `${base}/${r.path}`;
      return [{ href, label: humanize(m), icon: r.icon, active: pathname.startsWith(href) }];
    }),
    ...(ws.data
      ? [
          { href: `${base}/team`, label: "Team", icon: "🧑‍🤝‍🧑", active: pathname.startsWith(`${base}/team`) },
          ...(hasMinRole(ws.data.role, "MANAGER")
            ? [{ href: `${base}/settings`, label: "Settings", icon: "⚙️", active: pathname.startsWith(`${base}/settings`) }]
            : []),
        ]
      : []),
  ];
  const refresh = async () => {
    await Promise.all([ws.reload(), all.reload()]);
  };

  const switcher = (
    <select
      aria-label="Switch workspace"
      className="max-w-56 truncate rounded-md border border-[var(--lp-border)] bg-transparent px-2 py-1 text-sm font-semibold"
      value={workspaceId}
      onChange={(e) => (e.target.value === "__new" ? router.push("/onboarding") : router.push(`/w/${e.target.value}`))}
    >
      {(all.data ?? (ws.data ? [ws.data] : [])).map((w) => (
        <option key={w.id} value={w.id}>
          {w.name}
        </option>
      ))}
      <option value="__new">+ New workspace</option>
    </select>
  );

  return (
    <AdminShell
      homeHref={base}
      productNav={nav}
      titleSlot={switcher}
      onSearch={setQuery}
      linkComponent={Link}
      rightSlot={
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="Account and data" labelIcon={<span aria-hidden>⚙️</span>} href="/account" />
          </UserButton.MenuItems>
        </UserButton>
      }
    >
      {ws.error ? (
        <>
          <ErrorNote error={ws.error} />
          <Link href="/workspaces" className="text-sm underline">
            Back to your workspaces
          </Link>
        </>
      ) : !ws.data ? (
        <Loading />
      ) : (
        <WorkspaceProvider value={ws.data} refresh={refresh}>{children}</WorkspaceProvider>
      )}
    </AdminShell>
  );
}
