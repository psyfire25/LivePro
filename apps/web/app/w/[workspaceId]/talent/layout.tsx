"use client";

import { ModuleTabs, type Tab } from "@/components/module-tabs";
import { RequireModule } from "@/components/require-module";

const TABS: Tab[] = [
  { path: "", label: "Line-up" },
  { path: "/artists", label: "Artists" },
];

export default function TalentLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireModule module="TALENT">
      <ModuleTabs module="talent" label="Talent" tabs={TABS} />
      {children}
    </RequireModule>
  );
}
