"use client";

import { Empty, PageHeader } from "@/components/page";
import { RequireModule } from "@/components/require-module";

export default function TradersPage() {
  return (
    <RequireModule module="TRADERS">
      <PageHeader title="Traders" subtitle="Point of sale, kitchen display and stock for the businesses trading at your events." />
      <Empty>
        Traders is moving over from the standalone LivePro Traders app. Until it lands here, keep using that app.
      </Empty>
    </RequireModule>
  );
}
