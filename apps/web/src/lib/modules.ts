import type { ModuleName } from "@livepro/core";

/** Where each module lives inside a workspace, and its icon in the nav rail. */
export const MODULE_ROUTES: Partial<Record<ModuleName, { path: string; icon: string }>> = {
  PRODUCTION: { path: "production", icon: "🎬" },
  STAFFING: { path: "staffing", icon: "👥" },
  TALENT: { path: "talent", icon: "🎤" },
  FINANCE: { path: "finance", icon: "💰" },
  TRADERS: { path: "traders", icon: "🛒" },
};
