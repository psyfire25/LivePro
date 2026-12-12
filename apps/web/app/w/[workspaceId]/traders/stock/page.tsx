"use client";

import type { StockItem } from "@livepro/core";
import { parseMoney } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useState } from "react";
import { Empty, ErrorNote, Field, Loading, Select } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan } from "@/components/workspace-context";
import { useTraders } from "@/modules/traders/context";
import { useAsync } from "@/lib/use-async";

type Reason = "RESTOCK" | "WASTE" | "ADJUSTMENT";
const fmtQty = (n: number) => Number(n.toFixed(3)).toString();

export default function StockPage() {
  const { t, money } = useTraders();
  const isLead = useCan("LEAD");
  const isManager = useCan("MANAGER");
  const { query } = useSearch();
  const stock = useAsync(() => t.stock(), [t]);
  const [error, setError] = useState<string>();
  const [adding, setAdding] = useState(false);

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await stock.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (stock.error) return <ErrorNote error={stock.error} />;
  if (!stock.data) return <Loading />;
  const q = query.trim().toLowerCase();
  const rows = stock.data.filter((s) => !q || s.name.toLowerCase().includes(q));
  const low = stock.data.filter((s) => s.low);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm opacity-70">
          {low.length ? `${low.length} item${low.length === 1 ? "" : "s"} running low.` : "Nothing running low."} Sales take
          stock automatically from each menu item&apos;s recipe.
        </p>
        {isManager && !adding && <Button onClick={() => setAdding(true)}>Add stock item</Button>}
      </div>
      <ErrorNote error={error} />
      {adding && (
        <NewStockForm
          onCancel={() => setAdding(false)}
          onSave={async (input) => {
            if (await act(() => t.createStock(input))) setAdding(false);
          }}
        />
      )}
      {rows.length === 0 ? (
        <Empty>{q ? "Nothing matches." : "No stock items yet."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[var(--lp-border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--lp-nav-hover)]">
              <tr>
                <th className="p-2">Item</th>
                <th className="p-2 text-right">In stock</th>
                <th className="p-2 text-right">Low at</th>
                <th className="p-2">Supplier</th>
                <th className="p-2 text-right">Cost</th>
                {isLead && <th className="p-2">Adjust</th>}
                {isManager && <th className="p-2" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-[var(--lp-border)]">
                  <td className="p-2 font-medium">{s.name}</td>
                  <td className="p-2 text-right tabular-nums">
                    {s.low && (
                      <span className="mr-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                        ⚠ Low
                      </span>
                    )}
                    {fmtQty(s.quantity)} {s.unit}
                  </td>
                  <td className="p-2 text-right tabular-nums">{s.lowAt ?? "–"}</td>
                  <td className="p-2">{s.supplier ?? "–"}</td>
                  <td className="p-2 text-right">{s.costMinor != null ? money(s.costMinor) : "–"}</td>
                  {isLead && (
                    <td className="p-2">
                      <AdjustForm item={s} onAdjust={(delta, reason) => act(() => t.adjustStock(s.id, delta, reason))} />
                    </td>
                  )}
                  {isManager && (
                    <td className="p-2 text-right">
                      <button
                        className="text-xs text-red-600 hover:underline"
                        onClick={() => window.confirm(`Delete ${s.name}? Recipes that use it lose this ingredient.`) && act(() => t.deleteStock(s.id))}
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function AdjustForm({ item, onAdjust }: { item: StockItem; onAdjust: (delta: number, reason: Reason) => Promise<boolean> }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState<Reason>("RESTOCK");
  return (
    <form
      className="flex gap-1"
      onSubmit={async (e) => {
        e.preventDefault();
        const n = Number(amount);
        if (!n) return;
        // Restock adds; waste removes; an adjustment takes the sign as typed.
        const delta = reason === "RESTOCK" ? Math.abs(n) : reason === "WASTE" ? -Math.abs(n) : n;
        if (await onAdjust(delta, reason)) setAmount("");
      }}
    >
      <Input aria-label={`Amount of ${item.name}`} className="w-20" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={item.unit} />
      <Select aria-label="Reason" className="w-32" value={reason} onChange={(e) => setReason(e.target.value as Reason)}>
        <option value="RESTOCK">Restock +</option>
        <option value="WASTE">Waste −</option>
        <option value="ADJUSTMENT">Count ±</option>
      </Select>
      <Button type="submit" variant="outline">Save</Button>
    </form>
  );
}

function NewStockForm({ onSave, onCancel }: {
  onSave: (i: { name: string; unit: string; quantity: number; lowAt: number | null; costMinor: number | null; supplier: string | null }) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({ name: "", unit: "each", quantity: "", lowAt: "", cost: "", supplier: "" });
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="lp-card mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        const cost = f.cost ? parseMoney(f.cost) : null;
        if (!f.name.trim()) return setError("Give the item a name.");
        if (f.cost && cost === null) return setError("Cost should look like 2.50.");
        onSave({
          name: f.name.trim(),
          unit: f.unit.trim() || "each",
          quantity: Number(f.quantity) || 0,
          lowAt: f.lowAt ? Number(f.lowAt) : null,
          costMinor: cost,
          supplier: f.supplier.trim() || null,
        });
      }}
    >
      <div className="sm:col-span-3 lg:col-span-6"><ErrorNote error={error} /></div>
      <Field label="Name"><Input value={f.name} onChange={set("name")} autoFocus /></Field>
      <Field label="Unit"><Input value={f.unit} onChange={set("unit")} placeholder="kg, l, each" /></Field>
      <Field label="Starting stock"><Input inputMode="decimal" value={f.quantity} onChange={set("quantity")} /></Field>
      <Field label="Warn when at or below"><Input inputMode="decimal" value={f.lowAt} onChange={set("lowAt")} /></Field>
      <Field label="Cost per unit"><Input inputMode="decimal" value={f.cost} onChange={set("cost")} /></Field>
      <Field label="Supplier"><Input value={f.supplier} onChange={set("supplier")} /></Field>
      <div className="flex gap-2">
        <Button type="submit">Add</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
