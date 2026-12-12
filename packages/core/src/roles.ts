import type { ModuleName, WorkspaceRole } from "./types";

const RANK: Record<WorkspaceRole, number> = { STAFF: 1, LEAD: 2, MANAGER: 3, DIRECTOR: 4 };

/** Mirrors the API's checks so UIs can hide actions the user can't take. */
export function hasMinRole(role: WorkspaceRole | undefined, min: WorkspaceRole): boolean {
  return !!role && RANK[role] >= RANK[min];
}

export const MODULES: { key: ModuleName; label: string; description: string }[] = [
  { key: "PRODUCTION", label: "Production", description: "Events, stages, run of show and tasks" },
  { key: "STAFFING", label: "Staffing", description: "Crew rosters, shifts and requests" },
  { key: "TALENT", label: "Talent", description: "Artists, bookings and contracts" },
  { key: "FINANCE", label: "Finance", description: "Budgets, expenses and invoices" },
  { key: "TRADERS", label: "Traders", description: "Point of sale, kitchen display and stock" },
];
