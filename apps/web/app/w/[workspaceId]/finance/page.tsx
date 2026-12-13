"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader, Section, Select } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { fmtDate } from "@/lib/format";
import { useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { BudgetBar, categoryLabel, Stat, useFinance } from "@/modules/finance/shared";

type Range = "all" | "year" | "upcoming";

function rangeFor(r: Range): { from?: string; to?: string } {
  const now = new Date();
  if (r === "year") return { from: new Date(now.getFullYear(), 0, 1).toISOString(), to: new Date(now.getFullYear() + 1, 0, 1).toISOString() };
  if (r === "upcoming") return { from: now.toISOString() };
  return {};
}

export default function FinanceOverviewPage() {
  const ws = useWorkspace();
  const f = useFinance();
  const money = useMoney();
  const [range, setRange] = useState<Range>("all");
  const params = useMemo(() => rangeFor(range), [range]);
  const overview = useAsync(() => f.overview(params), [f, params]);

  const header = (
    <PageHeader
      title="Finance"
      subtitle="Money in and out across your events. Artist fees arrive here when a booking is confirmed."
      actions={
        <Select aria-label="Period" className="w-40" value={range} onChange={(e) => setRange(e.target.value as Range)}>
          <option value="all">All time</option>
          <option value="year">This year</option>
          <option value="upcoming">From today</option>
        </Select>
      }
    />
  );
  if (overview.error) return <>{header}<ErrorNote error={overview.error} /></>;
  if (!overview.data) return <>{header}<Loading /></>;
  const { totals, events, categories } = overview.data;
  const costs = categories.filter((c) => c.kind === "EXPENSE");
  const income = categories.filter((c) => c.kind === "INCOME");
  const maxCost = Math.max(1, ...costs.map((c) => c.actualMinor));

  return (
    <>
      {header}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Income" value={money(totals.incomeMinor)} note={totals.dueMinor ? `${money(totals.dueMinor)} still to come in` : "All received"} />
        <Stat label="Costs" value={money(totals.expenseMinor)} note={`${money(totals.expenseMinor - totals.owedMinor)} paid so far`} />
        <Stat
          label="Net"
          value={money(totals.netMinor)}
          note={totals.netMinor >= 0 ? "▲ in profit" : "▼ at a loss"}
          tone={totals.netMinor >= 0 ? "good" : "bad"}
        />
        <Stat label="Still to pay" value={money(totals.owedMinor)} note={<Link className="underline" href={`/w/${ws.id}/finance/entries?unpaid=1`}>See unpaid costs</Link>} />
      </div>

      <Section title="Events">
        {events.length === 0 ? (
          <Empty>No events in this period.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide opacity-70">
                  <th className="py-2 pr-2">Event</th>
                  <th className="p-2 text-right">Income</th>
                  <th className="p-2 text-right">Costs</th>
                  <th className="p-2 text-right">Net</th>
                  <th className="p-2">Costs against budget</th>
                </tr>
              </thead>
              <tbody>
                {events.map((ev) => (
                  <tr key={ev.id} className="border-t border-[var(--lp-border)]">
                    <td className="py-2 pr-2">
                      <Link className="font-medium hover:underline" href={`/w/${ws.id}/finance/events/${ev.id}`}>{ev.name}</Link>
                      <div className="text-xs opacity-60">{fmtDate(ev.startAt)}</div>
                    </td>
                    <td className="p-2 text-right tabular-nums">{money(ev.totals.incomeMinor)}</td>
                    <td className="p-2 text-right tabular-nums">{money(ev.totals.expenseMinor)}</td>
                    <td className={`p-2 text-right font-medium tabular-nums ${ev.totals.netMinor < 0 ? "text-red-700 dark:text-red-400" : ""}`}>
                      {money(ev.totals.netMinor)}
                    </td>
                    <td className="p-2">
                      <BudgetBar actual={ev.totals.expenseMinor} budget={ev.budgetExpenseMinor} label={`${ev.name} costs against budget`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Costs by category">
          {costs.length === 0 ? (
            <Empty>No costs yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {costs.sort((a, b) => b.actualMinor - a.actualMinor).map((c) => (
                <li key={c.category} className="grid grid-cols-[7rem_1fr_7rem] items-center gap-3 text-sm">
                  <span>{categoryLabel(c.category)}</span>
                  <span className="h-2 rounded-full bg-[var(--lp-nav-hover)]" aria-hidden>
                    <span className="block h-full rounded-full bg-blue-700" style={{ width: `${(c.actualMinor / maxCost) * 100}%` }} />
                  </span>
                  <span className="text-right tabular-nums">{money(c.actualMinor)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Income by category">
          {income.length === 0 ? (
            <Empty>No income yet.</Empty>
          ) : (
            <ul className="divide-y divide-[var(--lp-border)] text-sm">
              {income.sort((a, b) => b.actualMinor - a.actualMinor).map((c) => (
                <li key={c.category} className="flex justify-between py-2">
                  <span>{categoryLabel(c.category)}</span>
                  <span className="tabular-nums">{money(c.actualMinor)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
