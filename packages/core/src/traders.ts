// Traders: shapes returned by /workspaces/:id/traders, plus till logic shared by web and mobile.

export type OrderStatus = "OPEN" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
export type OrderType = "DINE_IN" | "TAKEAWAY";
export type PaymentMethod = "CASH" | "CARD" | "CONTACTLESS" | "OTHER";
export type StockReason = "SALE" | "RESTOCK" | "ADJUSTMENT" | "WASTE";

export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  priceMinor: number;
  available: boolean;
  allergens: string[];
  sortOrder: number;
  ingredients: { stockItemId: string; quantity: number; stockItem: { name: string; unit: string } }[];
}

export interface Menu {
  categories: MenuCategory[];
  items: MenuItem[];
}

export interface StockItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  lowAt: number | null;
  costMinor: number | null;
  supplier: string | null;
  low: boolean;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  delta: number;
  reason: StockReason;
  orderId: string | null;
  userId: string | null;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  menuItemId: string | null;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  notes: string | null;
}

export interface Order {
  id: string;
  number: number;
  status: OrderStatus;
  type: OrderType;
  payment: PaymentMethod;
  customerName: string | null;
  totalMinor: number;
  placedAt: string;
  items: OrderItem[];
}

export interface SalesReport {
  from: string;
  to: string;
  currency: string;
  orderCount: number;
  revenueMinor: number;
  averageMinor: number;
  byPayment: { payment: PaymentMethod; count: number; totalMinor: number }[];
  topItems: { name: string; quantity: number; totalMinor: number }[];
  byHour: { hour: string; count: number; totalMinor: number }[];
}

export interface OrderLineInput {
  menuItemId: string;
  quantity: number;
  notes?: string;
  /** Snapshot from the till, used only if the item is deleted before the order syncs. */
  name?: string;
  unitPriceMinor?: number;
}

export interface OrderInput {
  id: string;
  payment: PaymentMethod;
  type?: OrderType;
  customerName?: string;
  placedAt?: string;
  items: OrderLineInput[];
}

export type SyncResult =
  | { id: string; status: "created" | "duplicate"; number: number }
  | { id: string; status: "rejected"; error: string };

export interface MenuItemInput {
  name: string;
  priceMinor: number;
  description?: string;
  categoryId?: string | null;
  available?: boolean;
  allergens?: string[];
  sortOrder?: number;
  ingredients?: { stockItemId: string; quantity: number }[];
}

export interface StockItemInput {
  name: string;
  unit?: string;
  quantity?: number;
  lowAt?: number | null;
  costMinor?: number | null;
  supplier?: string | null;
}

// ─── Money ────────────────────────────────────────────────────────────────

const formatters = new Map<string, Intl.NumberFormat>();

/** 1250, "GBP" → "£12.50". */
export function formatMoney(minor: number, currency = "GBP", locale?: string): string {
  const key = `${locale ?? ""}|${currency}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: "currency", currency });
    formatters.set(key, f);
  }
  return f.format(minor / 100);
}

/**
 * "12.5" → 1250, "1,200" → 120000, "12,50" → 1250. Returns null for anything
 * that isn't a non-negative amount.
 */
export function parseMoney(input: string): number | null {
  let s = input.trim().replace(/[^\d.,-]/g, "");
  if (s.includes(".") || /^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

// ─── Cart ─────────────────────────────────────────────────────────────────

export interface CartLine {
  menuItemId: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  notes?: string;
}

/** Adds one of `item`, merging with an existing line that has no notes. */
export function addToCart(cart: CartLine[], item: Pick<MenuItem, "id" | "name" | "priceMinor">): CartLine[] {
  const i = cart.findIndex((l) => l.menuItemId === item.id && !l.notes);
  if (i >= 0) return cart.map((l, j) => (j === i ? { ...l, quantity: l.quantity + 1 } : l));
  return [...cart, { menuItemId: item.id, name: item.name, unitPriceMinor: item.priceMinor, quantity: 1 }];
}

/** Sets a line's quantity; zero or less removes it. */
export function setLineQuantity(cart: CartLine[], index: number, quantity: number): CartLine[] {
  if (quantity <= 0) return cart.filter((_, j) => j !== index);
  return cart.map((l, j) => (j === index ? { ...l, quantity } : l));
}

export const cartTotal = (cart: CartLine[]) => cart.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);
export const cartCount = (cart: CartLine[]) => cart.reduce((s, l) => s + l.quantity, 0);

/** Turns a cart into an order. `id` must be a fresh UUID, e.g. from `newOrderId()`. */
export function cartToOrder(
  cart: CartLine[],
  opts: { id: string; payment: PaymentMethod; type?: OrderType; customerName?: string; now?: Date },
): OrderInput {
  return {
    id: opts.id,
    payment: opts.payment,
    type: opts.type,
    customerName: opts.customerName?.trim() || undefined,
    placedAt: (opts.now ?? new Date()).toISOString(),
    items: cart.map((l) => ({
      menuItemId: l.menuItemId,
      quantity: l.quantity,
      notes: l.notes,
      name: l.name,
      unitPriceMinor: l.unitPriceMinor,
    })),
  };
}

// ─── Kitchen ──────────────────────────────────────────────────────────────

/** The next step for an order on the kitchen screen, if any. */
export function nextKitchenStatus(status: OrderStatus): OrderStatus | null {
  return status === "OPEN" ? "PREPARING" : status === "PREPARING" ? "READY" : status === "READY" ? "COMPLETED" : null;
}

// ─── Offline outbox ───────────────────────────────────────────────────────

/** Minimal async key-value store: localStorage on web, expo-sqlite's kv-store on mobile. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface OutboxState {
  pending: OrderInput[];
  /** Orders the server refused; kept so someone can look at them. */
  rejected: { order: OrderInput; error: string }[];
}

export interface FlushResult {
  sent: number;
  rejected: number;
  /** True when the server couldn't be reached; nothing was removed. */
  offline: boolean;
}

/**
 * Orders the till has taken but the server hasn't confirmed. Every order goes
 * through here: enqueue first, then flush. The server ignores ids it already
 * has, so flushing twice (or after a crash mid-flush) is always safe.
 */
export function createOutbox(opts: {
  store: KeyValueStore;
  key: string;
  send: (orders: OrderInput[]) => Promise<SyncResult[]>;
  batchSize?: number;
}) {
  const { store, key, send, batchSize = 50 } = opts;
  let flushing: Promise<FlushResult> | null = null;
  const listeners = new Set<(r: SyncResult) => void>();

  async function read(): Promise<OutboxState> {
    const raw = await store.getItem(key);
    if (!raw) return { pending: [], rejected: [] };
    try {
      const s = JSON.parse(raw) as Partial<OutboxState>;
      return { pending: s.pending ?? [], rejected: s.rejected ?? [] };
    } catch {
      return { pending: [], rejected: [] };
    }
  }
  const write = (s: OutboxState) => store.setItem(key, JSON.stringify(s));

  async function doFlush(): Promise<FlushResult> {
    let sent = 0;
    let rejected = 0;
    for (;;) {
      const state = await read();
      const batch = state.pending.slice(0, batchSize);
      if (batch.length === 0) return { sent, rejected, offline: false };
      let results: SyncResult[];
      try {
        results = await send(batch);
      } catch (e) {
        // A 4xx means the request itself is wrong and retrying won't help;
        // anything else (network down, 5xx) is worth retrying later.
        const status = (e as { status?: number }).status;
        if (status && status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429) {
          const error = e instanceof Error ? e.message : String(e);
          const fresh = await read();
          const ids = new Set(batch.map((o) => o.id));
          await write({
            pending: fresh.pending.filter((o) => !ids.has(o.id)),
            rejected: [...fresh.rejected, ...batch.map((order) => ({ order, error }))],
          });
          rejected += batch.length;
          continue;
        }
        return { sent, rejected, offline: true };
      }
      for (const r of results) for (const l of listeners) l(r);
      const byId = new Map(results.map((r) => [r.id, r]));
      const fresh = await read(); // orders may have been enqueued while we were sending
      const done = new Set<string>();
      const newlyRejected: OutboxState["rejected"] = [];
      for (const o of batch) {
        const r = byId.get(o.id);
        if (!r) continue;
        done.add(o.id);
        if (r.status === "rejected") newlyRejected.push({ order: o, error: r.error });
        else sent += 1;
      }
      rejected += newlyRejected.length;
      await write({
        pending: fresh.pending.filter((o) => !done.has(o.id)),
        rejected: [...fresh.rejected, ...newlyRejected],
      });
      if (done.size === 0) return { sent, rejected, offline: false }; // server answered nothing useful
    }
  }

  return {
    read,
    async enqueue(order: OrderInput) {
      const s = await read();
      if (!s.pending.some((o) => o.id === order.id)) s.pending.push(order);
      await write(s);
    },
    /** Sends pending orders. Concurrent calls share one run. */
    flush(): Promise<FlushResult> {
      flushing ??= doFlush().finally(() => {
        flushing = null;
      });
      return flushing;
    },
    /** Called with the server's answer for each order sent. Returns an unsubscribe function. */
    onResult(listener: (r: SyncResult) => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async dismissRejected(id: string) {
      const s = await read();
      await write({ ...s, rejected: s.rejected.filter((r) => r.order.id !== id) });
    },
  };
}

export type Outbox = ReturnType<typeof createOutbox>;

/**
 * A v4 UUID for a new order. `crypto.randomUUID` exists only in secure
 * contexts (HTTPS or localhost), so a till opened over plain http on a local
 * network falls back to `getRandomValues`, which is available everywhere.
 */
export function newOrderId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
