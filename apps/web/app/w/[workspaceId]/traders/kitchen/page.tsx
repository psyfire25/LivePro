"use client";

import { nextKitchenStatus, type Order, type OrderStatus } from "@livepro/core";
import { useEffect, useState } from "react";
import { Empty, ErrorNote, Loading } from "@/components/page";
import { useCan } from "@/components/workspace-context";
import { useTraders } from "@/modules/traders/context";
import { humanize } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

const COLUMNS: { status: OrderStatus; title: string; action: string }[] = [
  { status: "OPEN", title: "New", action: "Start" },
  { status: "PREPARING", title: "Preparing", action: "Ready" },
  { status: "READY", title: "Ready for pickup", action: "Collected" },
];

export default function KitchenPage() {
  const { t } = useTraders();
  const canCancel = useCan("LEAD");
  const orders = useAsync(() => t.orders({ status: ["OPEN", "PREPARING", "READY"], limit: 200 }), [t]);
  const [error, setError] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  const { reload } = orders;

  // Poll for new orders and keep the "minutes waiting" fresh.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void reload();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reload]);

  async function move(o: Order, status: OrderStatus) {
    setError(undefined);
    try {
      await t.setOrderStatus(o.id, status);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the order.");
    }
  }

  if (orders.error && !orders.data) return <ErrorNote error={orders.error} />;
  if (!orders.data) return <Loading />;
  // Oldest first: that's the order the kitchen works in.
  const sorted = [...orders.data].sort((a, b) => a.placedAt.localeCompare(b.placedAt));

  return (
    <>
      <ErrorNote error={error} />
      {sorted.length === 0 && <Empty>No orders waiting. New orders appear here automatically.</Empty>}
      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const list = sorted.filter((o) => o.status === col.status);
          return (
            <section key={col.status} aria-label={col.title}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide opacity-70">
                {col.title} <span className="tabular-nums">({list.length})</span>
              </h2>
              <div className="space-y-3">
                {list.map((o) => {
                  const mins = Math.max(0, Math.floor((now - new Date(o.placedAt).getTime()) / 60_000));
                  const next = nextKitchenStatus(o.status);
                  return (
                    <article key={o.id} className={`lp-card ${mins >= 15 && o.status !== "READY" ? "ring-2 ring-amber-500" : ""}`}>
                      <header className="mb-2 flex items-baseline justify-between">
                        <span className="text-2xl font-bold tabular-nums">#{o.number}</span>
                        <span className="text-sm opacity-70">
                          {mins} min · {humanize(o.type)}
                        </span>
                      </header>
                      {o.customerName && <div className="mb-1 text-sm font-medium">{o.customerName}</div>}
                      <ul className="mb-3 space-y-1 text-sm">
                        {o.items.map((i) => (
                          <li key={i.id}>
                            <span className="font-semibold tabular-nums">{i.quantity}×</span> {i.name}
                            {i.notes && <div className="pl-6 text-xs italic opacity-80">{i.notes}</div>}
                          </li>
                        ))}
                      </ul>
                      <div className="flex gap-2">
                        {next && (
                          <button
                            onClick={() => move(o, next)}
                            className="flex-1 rounded-md bg-[var(--lp-fg)] py-2 text-sm font-semibold text-[var(--lp-bg)]"
                          >
                            {col.action}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            onClick={() => window.confirm(`Cancel order #${o.number}? Its stock goes back.`) && move(o, "CANCELLED")}
                            className="rounded-md border border-[var(--lp-border)] px-3 text-sm"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
