import { hasMinRole, type ModuleName, type WorkspaceRole } from "@livepro/core";

/** Where each module lives inside a workspace, and its icon in the nav rail. */
export const MODULE_ROUTES: Partial<Record<ModuleName, { path: string; icon: string; min?: WorkspaceRole }>> = {
  PRODUCTION: { path: "production", icon: "🎬" },
  STAFFING: { path: "staffing", icon: "👥" },
  TALENT: { path: "talent", icon: "🎤" },
  FINANCE: { path: "finance", icon: "💰", min: "MANAGER" },
  TRADERS: { path: "traders", icon: "🛒" },
};

/** Modules this role can open, in the workspace's order. */
export const visibleModules = (modules: ModuleName[], role: WorkspaceRole) =>
  modules.filter((m) => MODULE_ROUTES[m] && hasMinRole(role, MODULE_ROUTES[m]!.min ?? "STAFF"));
