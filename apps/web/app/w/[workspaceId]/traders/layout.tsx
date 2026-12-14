"use client";

import { ModuleTabs, type Tab } from "@/components/module-tabs";
import { RequireModule } from "@/components/require-module";
import { TradersProvider } from "@/modules/traders/context";

const TABS: Tab[] = [
  { path: "", label: "Till" },
  { path: "/kitchen", label: "Kitchen" },
  { path: "/stock", label: "Stock" },
  { path: "/menu", label: "Menu", min: "MANAGER" },
  { path: "/reports", label: "Reports", min: "MANAGER" },
];

export default function TradersLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireModule module="TRADERS">
      <TradersProvider>
        <ModuleTabs module="traders" label="Traders" tabs={TABS} />
        {children}
      </TradersProvider>
    </RequireModule>
  );
}
