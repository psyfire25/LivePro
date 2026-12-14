import { describe, expect, it, vi } from "vitest";
import {
  newOrderId,
  addToCart,
  cartToOrder,
  cartTotal,
  createOutbox,
  formatMoney,
  nextKitchenStatus,
  parseMoney,
  setLineQuantity,
  type KeyValueStore,
  type OrderInput,
  type SyncResult,
} from "./traders";

const memoryStore = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
  };
};

const order = (id: string): OrderInput => ({ id, payment: "CASH", items: [{ menuItemId: "m1", quantity: 1 }] });
const ok = (orders: OrderInput[]): SyncResult[] => orders.map((o, i) => ({ id: o.id, status: "created", number: i + 1 }));

describe("money", () => {
  it("formats minor units", () => {
    expect(formatMoney(1250, "GBP", "en-GB")).toBe("£12.50");
    expect(formatMoney(5, "EUR", "en-GB")).toBe("€0.05");
  });

  it("parses typed prices", () => {
    expect(parseMoney("12.5")).toBe(1250);
    expect(parseMoney("£3")).toBe(300);
    expect(parseMoney("0,99")).toBe(99);
    expect(parseMoney("1,200")).toBe(120000);
    expect(parseMoney("£1,250.50")).toBe(125050);
    expect(parseMoney("1.999")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
  });
});

describe("cart", () => {
  const burger = { id: "b", name: "Burger", priceMinor: 850 };
  const chips = { id: "c", name: "Chips", priceMinor: 350 };

  it("merges repeat taps and totals", () => {
    let cart = addToCart([], burger);
    cart = addToCart(cart, burger);
    cart = addToCart(cart, chips);
    expect(cart).toHaveLength(2);
    expect(cart[0]!.quantity).toBe(2);
    expect(cartTotal(cart)).toBe(2050);
  });

  it("keeps lines with notes separate", () => {
    const cart = addToCart([{ menuItemId: "b", name: "Burger", unitPriceMinor: 850, quantity: 1, notes: "no onion" }], burger);
    expect(cart).toHaveLength(2);
  });

  it("removes a line at zero", () => {
    expect(setLineQuantity(addToCart([], burger), 0, 0)).toEqual([]);
  });

  it("builds an order with price snapshots", () => {
    const o = cartToOrder(addToCart([], burger), { id: "u1", payment: "CARD", customerName: "  ", now: new Date(0) });
    expect(o).toEqual({
      id: "u1",
      payment: "CARD",
      type: undefined,
      customerName: undefined,
      placedAt: "1970-01-01T00:00:00.000Z",
      items: [{ menuItemId: "b", quantity: 1, notes: undefined, name: "Burger", unitPriceMinor: 850 }],
    });
  });
});

describe("kitchen", () => {
  it("steps orders forward", () => {
    expect(nextKitchenStatus("OPEN")).toBe("PREPARING");
    expect(nextKitchenStatus("READY")).toBe("COMPLETED");
    expect(nextKitchenStatus("CANCELLED")).toBeNull();
  });
});

describe("outbox", () => {
  it("sends pending orders and clears them", async () => {
    const send = vi.fn(async (o: OrderInput[]) => ok(o));
    const box = createOutbox({ store: memoryStore(), key: "k", send });
    await box.enqueue(order("a"));
    await box.enqueue(order("a")); // enqueuing twice is harmless
    await box.enqueue(order("b"));
    const seen: string[] = [];
    const off = box.onResult((r) => seen.push(r.id));
    expect(await box.flush()).toEqual({ sent: 2, rejected: 0, offline: false });
    expect((await box.read()).pending).toEqual([]);
    expect(seen).toEqual(["a", "b"]);
    off();
  });

  it("keeps everything when offline", async () => {
    const box = createOutbox({
      store: memoryStore(),
      key: "k",
      send: async () => {
        throw new TypeError("Network request failed");
      },
    });
    await box.enqueue(order("a"));
    expect(await box.flush()).toEqual({ sent: 0, rejected: 0, offline: true });
    expect((await box.read()).pending.map((o) => o.id)).toEqual(["a"]);
  });

  it("treats server errors and expired sessions as temporary", async () => {
    for (const status of [500, 401]) {
      const box = createOutbox({
        store: memoryStore(),
        key: "k",
        send: async () => {
          throw Object.assign(new Error("nope"), { status });
        },
      });
      await box.enqueue(order("a"));
      expect((await box.flush()).offline).toBe(true);
      expect((await box.read()).pending).toHaveLength(1);
    }
  });

  it("moves refused orders aside so they don't block the queue", async () => {
    const box = createOutbox({
      store: memoryStore(),
      key: "k",
      send: async (orders) =>
        orders.map((o) => (o.id === "bad" ? { id: o.id, status: "rejected", error: "Menu item gone" } : { id: o.id, status: "duplicate", number: 1 })),
    });
    await box.enqueue(order("good"));
    await box.enqueue(order("bad"));
    expect(await box.flush()).toEqual({ sent: 1, rejected: 1, offline: false });
    const s = await box.read();
    expect(s.pending).toEqual([]);
    expect(s.rejected).toEqual([{ order: order("bad"), error: "Menu item gone" }]);
    await box.dismissRejected("bad");
    expect((await box.read()).rejected).toEqual([]);
  });

  it("doesn't lose orders taken while a flush is in flight", async () => {
    const store = memoryStore();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const box = createOutbox({
      store,
      key: "k",
      send: async (o) => {
        await gate;
        return ok(o);
      },
      batchSize: 10,
    });
    await box.enqueue(order("a"));
    const run = box.flush();
    await box.enqueue(order("late"));
    release();
    const res = await run;
    expect(res.sent).toBe(2); // the loop picks up "late" on its next pass
    expect((await box.read()).pending).toEqual([]);
  });

  it("shares one run between concurrent flushes and sends in batches", async () => {
    const send = vi.fn(async (o: OrderInput[]) => ok(o));
    const box = createOutbox({ store: memoryStore(), key: "k", send, batchSize: 2 });
    for (const id of ["a", "b", "c"]) await box.enqueue(order(id));
    const [r1, r2] = await Promise.all([box.flush(), box.flush()]);
    expect(r1).toBe(r2);
    expect(r1.sent).toBe(3);
    expect(send).toHaveBeenCalledTimes(2);
  });
});

describe("newOrderId", () => {
  it("makes v4 UUIDs without randomUUID", () => {
    const orig = globalThis.crypto.randomUUID;
    Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      const id = newOrderId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(newOrderId()).not.toBe(id);
    } finally {
      Object.defineProperty(globalThis.crypto, "randomUUID", { value: orig, configurable: true });
    }
  });
});
