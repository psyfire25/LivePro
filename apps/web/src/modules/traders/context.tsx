"use client";

import { createOutbox, formatMoney, type KeyValueStore, type Outbox } from "@livepro/core";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { useAsync } from "@/lib/use-async";

type TradersApi = ReturnType<ReturnType<typeof useApi>["traders"]>;

export type Traders = {
  t: TradersApi;
  currency: string;
  money: (minor: number) => string;
  outbox: Outbox;
};

const Ctx = createContext<Traders | null>(null);

const localStore: KeyValueStore = {
  getItem: async (k) => window.localStorage.getItem(k),
  setItem: async (k, v) => window.localStorage.setItem(k, v),
};

export function TradersProvider({ children }: { children: ReactNode }) {
  const ws = useWorkspace();
  const api = useApi();
  const t = useMemo(() => api.traders(ws.id), [api, ws.id]);
  const settings = useAsync(() => t.settings(), [t]);
  const currency = settings.data?.currency ?? "GBP";
  // One queue per workspace in this browser; it survives reloads. Kept apart
  // from the currency so loading settings doesn't create a second outbox.
  const outbox = useMemo(
    () => createOutbox({ store: localStore, key: `lp-outbox:${ws.id}`, send: (orders) => t.syncOrders(orders) }),
    [t, ws.id],
  );
  const value = useMemo<Traders>(
    () => ({ t, currency, money: (minor) => formatMoney(minor, currency), outbox }),
    [t, currency, outbox],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTraders(): Traders {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTraders must be used inside the traders section");
  return v;
}
