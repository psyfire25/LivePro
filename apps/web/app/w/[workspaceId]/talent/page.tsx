"use client";

import { PreviewBanner } from "@/components/page";
import { RequireModule } from "@/components/require-module";
import { TalentPreview } from "@/modules/talent/talent-page";

export default function Page() {
  return (
    <RequireModule module="TALENT">
      <PreviewBanner />
      <TalentPreview />
    </RequireModule>
  );
}
