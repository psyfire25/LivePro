"use client";

import type { BudgetLine, EntryKind, EventFinance, FinanceCategory } from "@livepro/core";
import { parseMoney } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader, Section } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { fmtDate } from "@/lib/format";
import { moneyInput, useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { BudgetBar, categoriesFor, categoryLabel, EntryForm, Stat, useFinance } from "@/modules/finance/shared";

export default function EventFinancePage() {
  const { eventId } = useParams<{ eventId: string }>();
  const ws = useWorkspace();
  const f = useFinance();
  const money = useMoney();
  const summary = useAsync(() => f.event(eventId), [f, eventId]);
  const entries = useAsync(() => f.entries({ eventId }), [f, eventId]);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string>();

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await Promise.all([summary.reload(), entries.reload()]);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (summary.error) return <ErrorNote error={summary.error} />;
  if (!summary.data) return <Loading />;
  const s = summary.data;
  const versus = (budget: number) => (budget ? `budget ${money(budget)}` : "no budget set");

  return (
    <>
      <PageHeader
        title={s.event.name}
        subtitle={
          <>
            {fmtDate(s.event.startAt)} ·{" "}
            <Link className="underline" href={`/w/${ws.id}/finance`}>All events</Link>
            {ws.modules.includes("PRODUCTION") && (
              <> · <Link className="underline" href={`/w/${ws.id}/production/events/${s.event.id}`}>Production</Link></>
            )}
          </>
        }
      />
      <ErrorNote error={error} />
      <div className={`mb-6 grid gap-4 sm:grid-cols-2 ${s.traders ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <Stat label="Income" value={money(s.totals.incomeMinor)} note={versus(s.budget.incomeMinor)} />
        <Stat label="Costs" value={money(s.totals.expenseMinor)} note={versus(s.budget.expenseMinor)} />
        <Stat
          label="Net"
          value={money(s.totals.netMinor)}
          note={s.budget.incomeMinor || s.budget.expenseMinor ? `budgeted ${money(s.budget.netMinor)}` : undefined}
          tone={s.totals.netMinor < 0 ? "bad" : undefined}
        />
        {s.traders && (
          <Stat
            label="Till takings"
            value={money(s.traders.salesMinor)}
            note={`${s.traders.orders} order${s.traders.orders === 1 ? "" : "s"} on the Traders till during the event`}
          />
        )}
      </div>

      <Section
        title="Budget"
        actions={!editing && <Button variant="outline" className="h-8 px-3" onClick={() => setEditing(true)}>Edit budget</Button>}
      >
        {editing ? (
          <BudgetEditor
            summary={s}
            onCancel={() => setEditing(false)}
            onSave={async (lines) => {
              if (await act(() => f.setBudget(eventId, lines))) setEditing(false);
            }}
          />
        ) : (
          <BudgetTable summary={s} money={money} />
        )}
      </Section>

      <Section title="Entries" actions={!adding && <Button variant="outline" className="h-8 px-3" onClick={() => setAdding(true)}>Add entry</Button>}>
        {adding && (
          <EntryForm
            events={[]}
            fixedEventId={eventId}
            onCancel={() => setAdding(false)}
            onSave={async (v) => {
              const ok = await act(() => f.createEntry(v));
              if (ok) setAdding(false);
              return ok;
            }}
          />
        )}
        {!entries.data ? (
          <Loading />
        ) : entries.data.length === 0 ? (
          <Empty>Nothing recorded for this event yet.</Empty>
        ) : (
          <ul className="divide-y divide-[var(--lp-border)] text-sm">
            {entries.data.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <div className="font-medium">{e.description}</div>
                  <div className="text-xs opacity-60">
                    {categoryLabel(e.category)}{e.counterparty ? ` · ${e.counterparty}` : ""} · {fmtDate(e.date)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-20 text-right text-xs opacity-70">{e.paid ? (e.kind === "INCOME" ? "✓ Received" : "✓ Paid") : e.kind === "INCOME" ? "To come in" : "To pay"}</span>
                  <span className="w-28 text-right font-medium tabular-nums">{e.kind === "INCOME" ? "+" : "−"}{money(e.amountMinor)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs opacity-60">
          Mark entries paid on the <Link className="underline" href={`/w/${ws.id}/finance/entries?eventId=${eventId}`}>Ledger</Link>.
        </p>
      </Section>
    </>
  );
}

function BudgetTable({ summary: s, money }: { summary: EventFinance; money: (m: number) => string }) {
  if (s.lines.length === 0) return <Empty>No budget or entries yet. Set a budget to track spending against it.</Empty>;
  return (
    <div className="overflow-x-auto">
      {(["EXPENSE", "INCOME"] as EntryKind[]).map((kind) => {
        const lines = s.lines.filter((l) => l.kind === kind);
        if (!lines.length) return null;
        return (
          <table key={kind} className="mb-4 w-full table-fixed text-left text-sm">
            <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wide opacity-70">{kind === "EXPENSE" ? "Costs" : "Income"}</caption>
            <thead>
              <tr className="text-xs opacity-70">
                <th className="w-1/4 py-1 pr-2 font-medium">Category</th>
                <th className="w-1/6 p-1 text-right font-medium">Budget</th>
                <th className="w-1/6 p-1 text-right font-medium">Actual</th>
                <th className="p-1 pl-4 font-medium">{kind === "EXPENSE" ? "Spent" : "Reached"}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.category} className="border-t border-[var(--lp-border)]">
                  <td className="py-2 pr-2">{categoryLabel(l.category)}</td>
                  <td className="p-1 text-right tabular-nums">{l.budgetMinor ? money(l.budgetMinor) : "–"}</td>
                  <td className="p-1 text-right tabular-nums">{money(l.actualMinor)}</td>
                  <td className="p-1 pl-4">
                    {kind === "EXPENSE" ? (
                      <BudgetBar actual={l.actualMinor} budget={l.budgetMinor} label={`${categoryLabel(l.category)} spent against budget`} />
                    ) : l.budgetMinor ? (
                      <span className="text-xs tabular-nums opacity-70">{Math.round((l.actualMinor / l.budgetMinor) * 100)}% of target</span>
                    ) : (
                      <span className="text-xs opacity-60">No target</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </div>
  );
}

function BudgetEditor({ summary, onSave, onCancel }: { summary: EventFinance; onSave: (l: BudgetLine[]) => void; onCancel: () => void }) {
  const initial: Record<string, string> = {};
  for (const l of summary.lines) initial[`${l.kind}:${l.category}`] = moneyInput(l.budgetMinor || null);
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string>();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const lines: BudgetLine[] = [];
        for (const [key, v] of Object.entries(values)) {
          if (!v.trim()) continue;
          const amount = parseMoney(v);
          const [kind, category] = key.split(":") as [EntryKind, FinanceCategory];
          if (amount === null) return setError(`${categoryLabel(category)} should look like 1,200.`);
          lines.push({ kind, category, amountMinor: amount });
        }
        onSave(lines);
      }}
    >
      <ErrorNote error={error} />
      <div className="grid gap-6 md:grid-cols-2">
        {(["EXPENSE", "INCOME"] as EntryKind[]).map((kind) => (
          <fieldset key={kind}>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-70">{kind === "EXPENSE" ? "Costs" : "Income target"}</legend>
            <div className="space-y-2">
              {categoriesFor(kind).map((c) => {
                const key = `${kind}:${c}`;
                const id = `budget-${kind}-${c}`;
                return (
                  <div key={key} className="grid grid-cols-[8rem_1fr] items-center gap-2">
                    <label htmlFor={id} className="text-sm">{categoryLabel(c)}</label>
                    <Input id={id} inputMode="decimal" value={values[key] ?? ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })} placeholder="–" />
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Button type="submit">Save budget</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
