"use client";

import type { WorkspaceRole, WorkspaceSummary } from "@livepro/core";
import { hasMinRole } from "@livepro/core";
import { createContext, useContext, type ReactNode } from "react";

const WorkspaceContext = createContext<WorkspaceSummary | null>(null);
const RefreshContext = createContext<() => Promise<void>>(async () => {});

export function WorkspaceProvider({
  value,
  refresh,
  children,
}: {
  value: WorkspaceSummary;
  refresh?: () => Promise<void>;
  children: ReactNode;
}) {
  return (
    <WorkspaceContext.Provider value={value}>
      <RefreshContext.Provider value={refresh ?? (async () => {})}>{children}</RefreshContext.Provider>
    </WorkspaceContext.Provider>
  );
}

/** Reloads the workspace (name, modules, role) after a settings change. */
export function useRefreshWorkspace() {
  return useContext(RefreshContext);
}

export function useWorkspace(): WorkspaceSummary {
  const ws = useContext(WorkspaceContext);
  if (!ws) throw new Error("useWorkspace must be used inside a workspace route");
  return ws;
}

/** True when the current user's role in this workspace is at least `min`. */
export function useCan(min: WorkspaceRole): boolean {
  return hasMinRole(useWorkspace().role, min);
}
