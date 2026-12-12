"use client";

import type { WorkspaceRole, WorkspaceSummary } from "@livepro/core";
import { hasMinRole } from "@livepro/core";
import { createContext, useContext, type ReactNode } from "react";

const WorkspaceContext = createContext<WorkspaceSummary | null>(null);

export function WorkspaceProvider({ value, children }: { value: WorkspaceSummary; children: ReactNode }) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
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
