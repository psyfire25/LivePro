import { createOutbox, formatMoney, type KeyValueStore, type OrderInput, type Outbox, type SyncResult } from "@livepro/core";
import Storage from "expo-sqlite/kv-store";
import { useMemo, useRef } from "react";
import { useApi } from "@/api";
import { useAsync } from "@/use-async";

/** Orders waiting to be sent live in SQLite, so they survive the app being closed. */
const store: KeyValueStore = {
  getItem: (k) => Storage.getItem(k),
  setItem: (k, v) => Storage.setItem(k, v),
};

type Sender = (orders: OrderInput[]) => Promise<SyncResult[]>;

/**
 * One outbox per workspace for the whole app, so two screens never flush the
 * same queue at once. The sender is swapped in on each render so it always
 * signs with the current session token.
 */
const outboxes = new Map<string, { outbox: Outbox; send: { current: Sender } }>();

export function outboxFor(workspaceId: string, send: Sender): Outbox {
  let entry = outboxes.get(workspaceId);
  if (!entry) {
    const ref = { current: send };
    entry = {
      send: ref,
      outbox: createOutbox({ store, key: `lp-outbox:${workspaceId}`, send: (orders) => ref.current(orders) }),
    };
    outboxes.set(workspaceId, entry);
  }
  entry.send.current = send;
  return entry.outbox;
}

export function useTraders(workspaceId: string) {
  const api = useApi();
  const t = useMemo(() => api.traders(workspaceId), [api, workspaceId]);
  const settings = useAsync(() => t.settings(), [t]);
  const currency = settings.data?.currency ?? "GBP";
  const tRef = useRef(t);
  tRef.current = t;
  const outbox = outboxFor(workspaceId, (orders) => tRef.current.syncOrders(orders));
  const money = useMemo(() => (minor: number) => formatMoney(minor, currency), [currency]);
  return { t, currency, money, outbox };
}
