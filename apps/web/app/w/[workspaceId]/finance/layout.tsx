"use client";

import { ModuleTabs, type Tab } from "@/components/module-tabs";
import { Empty } from "@/components/page";
import { RequireModule } from "@/components/require-module";
import { useCan } from "@/components/workspace-context";

const TABS: Tab[] = [
  { path: "", label: "Overview" },
  { path: "/entries", label: "Ledger" },
];

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
  const isManager = useCan("MANAGER");
  return (
    <RequireModule module="FINANCE">
      {isManager ? (
        <>
          <ModuleTabs module="finance" label="Finance" tabs={TABS} />
          {children}
        </>
      ) : (
        <Empty>Finance is for managers and directors of this workspace.</Empty>
      )}
    </RequireModule>
  );
}
