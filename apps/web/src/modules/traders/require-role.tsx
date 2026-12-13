"use client";

import type { WorkspaceRole } from "@livepro/core";
import type { ReactNode } from "react";
import { Empty } from "@/components/page";
import { useCan } from "@/components/workspace-context";
import { humanize } from "@/lib/format";

/** Hides a page from roles the API would refuse anyway. */
export function RequireRole({ min, children }: { min: WorkspaceRole; children: ReactNode }) {
  if (!useCan(min)) return <Empty>This page needs the {humanize(min).toLowerCase()} role or higher.</Empty>;
  return <>{children}</>;
}
