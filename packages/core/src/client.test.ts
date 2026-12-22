import { describe, expect, it, vi } from "vitest";
import { ApiError, createApiClient } from "./client";
import { hasMinRole } from "./roles";

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(body === undefined ? "" : JSON.stringify(body), { status }));
}

describe("createApiClient", () => {
  it("sends the bearer token and parses JSON", async () => {
    const f = fakeFetch(200, [{ id: "w1" }]);
    const api = createApiClient({ baseUrl: "http://api/", getToken: async () => "tok", fetch: f });
    expect(await api.workspaces.list()).toEqual([{ id: "w1" }]);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/workspaces");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("omits Authorization when signed out and encodes query params", async () => {
    const f = fakeFetch(200, []);
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => null, fetch: f });
    await api.events.list("w 1");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/events?workspaceId=w+1");
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("uploads a contract straight to storage, without our token", async () => {
    const replies = [
      { id: "f1", url: "https://blob/put", headers: { "x-content-type": "application/pdf" } },
      {},
      { id: "f1", name: "a.pdf" },
    ];
    const f = vi.fn(async () => new Response(JSON.stringify(replies.shift()), { status: 200 }));
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "tok", fetch: f });
    const file = Object.assign(new Blob(["hello"]), { name: "a.pdf" });
    expect(await api.talent("w").uploadContract("b1", file)).toMatchObject({ id: "f1" });
    const calls = f.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual([
      "http://api/workspaces/w/talent/bookings/b1/files",
      "https://blob/put",
      "http://api/workspaces/w/talent/files/f1/complete",
    ]);
    expect(calls[1]![1].headers).toEqual({ "x-content-type": "application/pdf" });
  });

  it("does not confirm a contract that storage refused", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "f1", url: "https://blob/put", headers: {} })))
      .mockResolvedValueOnce(new Response("", { status: 403 }));
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "tok", fetch: f });
    const file = Object.assign(new Blob(["hello"]), { name: "a.pdf" });
    await expect(api.talent("w").uploadContract("b1", file)).rejects.toThrow("could not be stored");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("sends JSON bodies", async () => {
    const f = fakeFetch(201, { id: "e1" });
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    await api.tasks.setStatus("e1", "t1", "DONE");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/events/e1/tasks/t1/status");
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(JSON.stringify({ status: "DONE" }));
  });

  it("approves staffing requests", async () => {
    const f = fakeFetch(200, { id: "r1", status: "APPROVED" });
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    await api.staffing.setRequestStatus("r 1", "APPROVED");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/staffing/requests/r%201/status");
    expect(init.method).toBe("PATCH");
    expect(init.body).toBe(JSON.stringify({ status: "APPROVED" }));
  });

  it("reaches talent and finance under the workspace", async () => {
    const f = fakeFetch(200, []);
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    await api.talent("w1").bookings({ eventId: "e1" });
    await api.finance("w1").entries({ kind: "EXPENSE", unpaid: true });
    await api.finance("w1").setBudget("e1", [{ kind: "INCOME", category: "TICKETS", amountMinor: 100 }]);
    const calls = f.mock.calls as unknown as [string, RequestInit][];
    expect(calls.map(([u]) => u)).toEqual([
      "http://api/workspaces/w1/talent/bookings?eventId=e1",
      "http://api/workspaces/w1/finance/entries?kind=EXPENSE&unpaid=true",
      "http://api/workspaces/w1/finance/events/e1/budget",
    ]);
    expect(calls[2]![1].method).toBe("PUT");
  });

  it("throws ApiError with the server message", async () => {
    const f = fakeFetch(403, { message: "Requires MANAGER role or higher" });
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    await expect(api.stages.create("e1", "Main")).rejects.toMatchObject({
      status: 403,
      message: "Requires MANAGER role or higher",
    });
    await expect(api.stages.create("e1", "Main")).rejects.toBeInstanceOf(ApiError);
  });

  it("handles empty 204 responses", async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 }));
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    await expect(api.notifications.markAllRead()).resolves.toBeUndefined();
  });
});

describe("hasMinRole", () => {
  it("ranks roles", () => {
    expect(hasMinRole("MANAGER", "LEAD")).toBe(true);
    expect(hasMinRole("STAFF", "LEAD")).toBe(false);
    expect(hasMinRole(undefined, "STAFF")).toBe(false);
  });

  it("scopes traders calls to the workspace", async () => {
    const f = fakeFetch(200, { results: [{ id: "o1", status: "created", number: 7 }] });
    const api = createApiClient({ baseUrl: "http://api", getToken: async () => "t", fetch: f });
    const t = api.traders("w/1");
    expect(await t.syncOrders([])).toEqual([{ id: "o1", status: "created", number: 7 }]);
    await t.orders({ status: ["OPEN", "PREPARING"], limit: 20 });
    const urls = f.mock.calls.map((c) => (c as unknown as [string])[0]);
    expect(urls).toEqual([
      "http://api/workspaces/w%2F1/traders/orders/sync",
      "http://api/workspaces/w%2F1/traders/orders?status=OPEN%2CPREPARING&limit=20",
    ]);
  });
});
