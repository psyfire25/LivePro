"use client";

import type { ModuleName } from "@livepro/core";
import type { ReactNode } from "react";
import { Empty } from "./page";
import { useWorkspace } from "./workspace-context";

export function RequireModule({ module, children }: { module: ModuleName; children: ReactNode }) {
  const ws = useWorkspace();
  if (!ws.modules.includes(module)) {
    return <Empty>This workspace doesn&apos;t have the {module.toLowerCase()} module turned on.</Empty>;
  }
  return <>{children}</>;
}
