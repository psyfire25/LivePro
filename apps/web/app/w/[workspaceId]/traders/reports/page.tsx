"use client";

import { useState } from "react";
import { Empty, ErrorNote, Loading } from "@/components/page";
import { RequireRole } from "@/modules/traders/require-role";
import { ReportBody } from "@/modules/traders/report-view";
import { useTraders } from "@/modules/traders/context";
import { useAsync } from "@/lib/use-async";

type Range = "today" | "7d" | "30d";
const RANGES: { key: Range; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
];

function rangeStart(r: Range): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (r === "7d") d.setDate(d.getDate() - 6);
  if (r === "30d") d.setDate(d.getDate() - 29);
  return d;
}

export default function ReportsPage() {
  return (
    <RequireRole min="MANAGER">
      <Reports />
    </RequireRole>
  );
}

function Reports() {
  const { t, money } = useTraders();
  const [range, setRange] = useState<Range>("today");
  const report = useAsync(
    () => t.sales({ from: rangeStart(range).toISOString(), to: new Date().toISOString() }),
    [t, range],
  );

  return (
    <>
      <div className="mb-6 flex gap-2" role="radiogroup" aria-label="Period">
        {RANGES.map((r) => (
          <button
            key={r.key}
            role="radio"
            aria-checked={range === r.key}
            onClick={() => setRange(r.key)}
            className={`rounded-full border px-3 py-1 text-sm ${range === r.key ? "border-[var(--lp-fg)] bg-[var(--lp-fg)] text-[var(--lp-bg)]" : "border-[var(--lp-border)]"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <ErrorNote error={report.error} />
      {!report.data ? (
        <Loading />
      ) : report.data.orderCount === 0 ? (
        <Empty>No sales in this period.</Empty>
      ) : (
        <ReportBody r={report.data} money={money} daily={range !== "today"} />
      )}
    </>
  );
}
