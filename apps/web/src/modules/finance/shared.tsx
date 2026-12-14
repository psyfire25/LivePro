"use client";

import type { EntryKind, Event, FinanceCategory, FinanceEntryInput } from "@livepro/core";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, parseMoney } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useMemo, useState, type ReactNode } from "react";
import { ErrorNote, Field, Select } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { humanize } from "@/lib/format";

export function useFinance() {
  const api = useApi();
  const ws = useWorkspace();
  return useMemo(() => api.finance(ws.id), [api, ws.id]);
}

export const categoryLabel = (c: FinanceCategory) => (c === "BAR" ? "Bar" : humanize(c));
export const categoriesFor = (kind: EntryKind) => (kind === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);

/** A headline figure. `tone` colours only the small note, never the number. */
export function Stat({ label, value, note, tone }: { label: string; value: string; note?: ReactNode; tone?: "good" | "bad" }) {
  const toneClass = tone === "good" ? "text-green-700 dark:text-green-400" : tone === "bad" ? "text-red-700 dark:text-red-400" : "opacity-60";
  return (
    <div className="lp-card">
      <div className="text-xs font-semibold uppercase tracking-wide opacity-70">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {note && <div className={`mt-1 text-xs ${toneClass}`}>{note}</div>}
    </div>
  );
}

/**
 * Spend against budget as a thin bar. Past 100% the bar turns red and the
 * text says by how much, so it never relies on colour alone.
 */
export function BudgetBar({ actual, budget, label }: { actual: number; budget: number; label: string }) {
  if (budget <= 0) return <span className="text-xs opacity-60">No budget</span>;
  const share = actual / budget;
  const over = share > 1;
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-2 w-28 overflow-hidden rounded-full bg-[var(--lp-nav-hover)]"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
      >
        <div className={`h-full rounded-full ${over ? "bg-red-600" : "bg-blue-700"}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
      </div>
      <span className={`text-xs tabular-nums ${over ? "font-semibold text-red-700 dark:text-red-400" : "opacity-70"}`}>
        {Math.round(share * 100)}%{over ? " · over" : ""}
      </span>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function EntryForm({
  events,
  fixedEventId,
  onSave,
  onCancel,
}: {
  events: Event[];
  fixedEventId?: string;
  onSave: (v: FinanceEntryInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    kind: "EXPENSE" as EntryKind,
    category: "PRODUCTION" as FinanceCategory,
    description: "",
    counterparty: "",
    amount: "",
    date: today(),
    eventId: fixedEventId ?? "",
    paid: false,
  });
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="lp-card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      aria-label="New entry"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(undefined);
        const amount = parseMoney(f.amount);
        if (!f.description.trim()) return setError("Say what it's for.");
        if (!amount) return setError("Amount should look like 250 or 1,250.00.");
        const ok = await onSave({
          kind: f.kind,
          category: f.category,
          description: f.description.trim(),
          counterparty: f.counterparty.trim() || null,
          amountMinor: amount,
          date: new Date(`${f.date}T12:00:00`).toISOString(),
          eventId: f.eventId || null,
          paid: f.paid,
        });
        if (ok) setF({ ...f, description: "", counterparty: "", amount: "", paid: false });
      }}
    >
      <div className="sm:col-span-2 lg:col-span-4"><ErrorNote error={error} /></div>
      <div role="radiogroup" className="flex items-end gap-1" aria-label="Money in or out">
        {(["EXPENSE", "INCOME"] as EntryKind[]).map((k) => (
          <Button
            key={k}
            type="button"
            role="radio"
            aria-checked={f.kind === k}
            variant={f.kind === k ? "primary" : "outline"}
            onClick={() => setF({ ...f, kind: k, category: categoriesFor(k)[0]! })}
          >
            {k === "EXPENSE" ? "Cost" : "Income"}
          </Button>
        ))}
      </div>
      <Field label="Category">
        <Select value={f.category} onChange={set("category")}>
          {categoriesFor(f.kind).map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
        </Select>
      </Field>
      <Field label="Amount"><Input inputMode="decimal" value={f.amount} onChange={set("amount")} placeholder="0.00" /></Field>
      <Field label="Date"><Input type="date" value={f.date} onChange={set("date")} /></Field>
      <div className="sm:col-span-2">
        <Field label="Description"><Input value={f.description} onChange={set("description")} placeholder={f.kind === "EXPENSE" ? "Sound hire" : "Advance tickets"} /></Field>
      </div>
      <Field label={f.kind === "EXPENSE" ? "Paid to" : "From"}><Input value={f.counterparty} onChange={set("counterparty")} /></Field>
      {!fixedEventId && (
        <Field label="Event">
          <Select value={f.eventId} onChange={set("eventId")}>
            <option value="">Not for one event</option>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
          </Select>
        </Field>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.paid} onChange={(e) => setF({ ...f, paid: e.target.checked })} />
        {f.kind === "EXPENSE" ? "Already paid" : "Already received"}
      </label>
      <div className="flex items-end gap-2 lg:col-start-4">
        <Button type="submit">Add</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
