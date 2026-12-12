"use client";

import {
  addToCart,
  cartCount,
  cartToOrder,
  newOrderId,
  cartTotal,
  setLineQuantity,
  type CartLine,
  type OrderType,
  type PaymentMethod,
  type SyncResult,
} from "@livepro/core";
import { Button, Input, useToast } from "@repo/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Empty, ErrorNote, Loading } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan } from "@/components/workspace-context";
import { useTraders } from "@/modules/traders/context";
import { useAsync } from "@/lib/use-async";
import { humanize } from "@/lib/format";

const PAYMENTS: PaymentMethod[] = ["CARD", "CONTACTLESS", "CASH", "OTHER"];

export default function TillPage() {
  const { t, money, outbox } = useTraders();
  const { query } = useSearch();
  const toast = useToast();
  const isManager = useCan("MANAGER");
  const menu = useAsync(() => t.menu(), [t]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<PaymentMethod>("CARD");
  const [type, setType] = useState<OrderType>("TAKEAWAY");
  const [customer, setCustomer] = useState("");
  const [category, setCategory] = useState<string | "all">("all");
  const [queue, setQueue] = useState({ pending: 0, rejected: [] as { id: string; error: string }[] });

  const refreshQueue = useCallback(async () => {
    const s = await outbox.read();
    setQueue({ pending: s.pending.length, rejected: s.rejected.map((r) => ({ id: r.order.id, error: r.error })) });
  }, [outbox]);

  const flush = useCallback(async () => {
    const r = await outbox.flush();
    await refreshQueue();
    return r;
  }, [outbox, refreshQueue]);

  // Retry queued orders on load, when the connection comes back, and every 15 seconds.
  useEffect(() => {
    void flush();
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(() => void flush(), 15_000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
    };
  }, [flush]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (menu.data?.items ?? []).filter(
      (i) => (category === "all" || i.categoryId === category) && (!q || i.name.toLowerCase().includes(q)),
    );
  }, [menu.data, category, query]);

  async function charge() {
    if (cart.length === 0) return;
    const total = cartTotal(cart);
    const order = cartToOrder(cart, { id: newOrderId(), payment, type, customerName: customer });
    // Queue first so a dropped connection can't lose the sale, then send.
    await outbox.enqueue(order);
    setCart([]);
    setCustomer("");
    const result = await new Promise<SyncResult | undefined>((resolve) => {
      const off = outbox.onResult((r) => {
        if (r.id === order.id) {
          off();
          resolve(r);
        }
      });
      void flush().then(() => {
        off();
        resolve(undefined); // not answered: still queued
      });
    });
    if (result && result.status !== "rejected") {
      toast.success(money(total), `Order #${result.number}`);
    } else if (result?.status === "rejected") {
      toast.error(result.error, "Order refused");
    } else {
      toast.warning("It will be sent when you're back online.", "Saved offline");
    }
  }

  if (menu.error) return <ErrorNote error={menu.error} />;
  if (!menu.data) return <Loading />;
  if (menu.data.items.length === 0) {
    return <Empty>{isManager ? "Your menu is empty. Add items on the Menu tab to start selling." : "The menu is empty. Ask a manager to add items."}</Empty>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <section aria-label="Menu">
        <div className="mb-4 flex flex-wrap gap-2">
          {[{ id: "all", name: "All" }, ...menu.data.categories].map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              aria-pressed={category === c.id}
              className={`rounded-full border px-3 py-1 text-sm ${category === c.id ? "border-[var(--lp-fg)] bg-[var(--lp-fg)] text-[var(--lp-bg)]" : "border-[var(--lp-border)]"}`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {items.map((i) => (
            <button
              key={i.id}
              disabled={!i.available}
              onClick={() => setCart((c) => addToCart(c, i))}
              className="lp-card flex min-h-24 flex-col justify-between text-left transition active:scale-[0.98] disabled:opacity-40"
            >
              <span className="font-medium">{i.name}</span>
              <span className="text-sm opacity-70">{i.available ? money(i.priceMinor) : "Sold out"}</span>
            </button>
          ))}
        </div>
      </section>

      <aside aria-label="Current order" className="lp-card h-fit lg:sticky lg:top-20">
        <h2 className="mb-3 font-semibold">Order {cartCount(cart) ? `(${cartCount(cart)})` : ""}</h2>
        {cart.length === 0 ? (
          <p className="text-sm opacity-60">Tap items to add them.</p>
        ) : (
          <ul className="mb-4 divide-y divide-[var(--lp-border)]">
            {cart.map((l, i) => (
              <li key={`${l.menuItemId}-${i}`} className="flex items-center gap-2 py-2 text-sm">
                <span className="flex-1">{l.name}</span>
                <button aria-label={`One less ${l.name}`} className="h-7 w-7 rounded border border-[var(--lp-border)]" onClick={() => setCart((c) => setLineQuantity(c, i, l.quantity - 1))}>−</button>
                <span className="w-5 text-center tabular-nums">{l.quantity}</span>
                <button aria-label={`One more ${l.name}`} className="h-7 w-7 rounded border border-[var(--lp-border)]" onClick={() => setCart((c) => setLineQuantity(c, i, l.quantity + 1))}>+</button>
                <span className="w-16 text-right tabular-nums">{money(l.unitPriceMinor * l.quantity)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-3">
          <Input placeholder="Customer name (optional)" value={customer} onChange={(e) => setCustomer(e.target.value)} />
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Order type">
            {(["TAKEAWAY", "DINE_IN"] as OrderType[]).map((v) => (
              <Choice key={v} on={type === v} onClick={() => setType(v)}>{humanize(v)}</Choice>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment">
            {PAYMENTS.map((p) => (
              <Choice key={p} on={payment === p} onClick={() => setPayment(p)}>{humanize(p)}</Choice>
            ))}
          </div>
          <Button className="h-12 w-full text-base" disabled={cart.length === 0} onClick={charge}>
            Charge {money(cartTotal(cart))}
          </Button>
          {cart.length > 0 && (
            <button className="w-full text-sm opacity-60 hover:underline" onClick={() => setCart([])}>Clear order</button>
          )}
        </div>

        {(queue.pending > 0 || queue.rejected.length > 0) && (
          <div className="mt-4 space-y-2 border-t border-[var(--lp-border)] pt-3 text-sm">
            {queue.pending > 0 && (
              <div className="flex items-center justify-between">
                <span>{queue.pending} order{queue.pending === 1 ? "" : "s"} waiting to send</span>
                <button className="underline" onClick={() => void flush()}>Retry</button>
              </div>
            )}
            {queue.rejected.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-2 text-red-700 dark:text-red-300">
                <span>Refused: {r.error}</span>
                <button className="underline" onClick={async () => { await outbox.dismissRejected(r.id); await refreshQueue(); }}>Dismiss</button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`rounded-md border px-2 py-2 text-sm ${on ? "border-[var(--lp-fg)] font-semibold" : "border-[var(--lp-border)] opacity-70"}`}
    >
      {children}
    </button>
  );
}
