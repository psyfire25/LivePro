"use client";

import { PreviewBanner } from "@/components/page";
import { RequireModule } from "@/components/require-module";
import { FinancePreview } from "@/modules/finance/finance-page";

export default function Page() {
  return (
    <RequireModule module="FINANCE">
      <PreviewBanner />
      <FinancePreview />
    </RequireModule>
  );
}
