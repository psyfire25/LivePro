import type { OrderInput } from "@livepro/core";
import { outboxFor } from "@/traders";

jest.mock("expo-sqlite/kv-store", () => {
  const data = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => void data.set(k, v),
    },
  };
});
jest.mock("@/api", () => ({ useApi: jest.fn() }));

const order = (id: string): OrderInput => ({ id, payment: "CASH", items: [{ menuItemId: "m", quantity: 1 }] });

describe("outboxFor", () => {
  it("shares one queue per workspace and sends with the latest sender", async () => {
    const offline = jest.fn().mockRejectedValue(new TypeError("Network request failed"));
    const a = outboxFor("ws1", offline);
    await a.enqueue(order("o1"));
    expect((await a.flush()).offline).toBe(true);

    const online = jest.fn(async (orders: OrderInput[]) => orders.map((o, i) => ({ id: o.id, status: "created" as const, number: i + 1 })));
    const b = outboxFor("ws1", online);
    expect(b).toBe(a);
    expect(await b.flush()).toMatchObject({ sent: 1, offline: false });
    expect(online).toHaveBeenCalledWith([expect.objectContaining({ id: "o1" })]);
    expect((await b.read()).pending).toHaveLength(0);

    expect(outboxFor("ws2", online)).not.toBe(a);
  });
});
