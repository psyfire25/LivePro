import { hasMinRole, nextKitchenStatus, type Order, type OrderStatus } from "@livepro/core";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api";
import { useTraders } from "@/traders";
import { useAsync } from "@/use-async";
import { Button, Card, Empty, ErrorText, Loading, Screen, Section, T, useTheme } from "@/ui";

const COLUMNS: { status: OrderStatus; title: string; action: string }[] = [
  { status: "OPEN", title: "New", action: "Start" },
  { status: "PREPARING", title: "Preparing", action: "Ready" },
  { status: "READY", title: "Ready for pickup", action: "Collected" },
];

export default function Kitchen() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId: string }>();
  const api = useApi();
  const { t } = useTraders(workspaceId);
  const theme = useTheme();
  const ws = useAsync(() => api.workspaces.get(workspaceId), [api, workspaceId]);
  const orders = useAsync(() => t.orders({ status: ["OPEN", "PREPARING", "READY"], limit: 200 }), [t]);
  const [error, setError] = useState<string>();
  const [pulling, setPulling] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { reload } = orders;
  const canCancel = hasMinRole(ws.data?.role, "LEAD");

  // Poll for new orders and keep the "minutes waiting" fresh.
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      void reload();
    }, 5000);
    return () => clearInterval(timer);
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

  function confirmCancel(o: Order) {
    Alert.alert(`Cancel order #${o.number}?`, "Its stock goes back on the shelf.", [
      { text: "Keep", style: "cancel" },
      { text: "Cancel order", style: "destructive", onPress: () => void move(o, "CANCELLED") },
    ]);
  }

  // Oldest first: that's the order the kitchen works in.
  const sorted = [...(orders.data ?? [])].sort((a, b) => a.placedAt.localeCompare(b.placedAt));

  return (
    <Screen
      refreshing={pulling}
      onRefresh={async () => {
        setPulling(true);
        await reload();
        setPulling(false);
      }}
    >
      <Stack.Screen options={{ title: "Kitchen" }} />
      <ErrorText error={error ?? (orders.data ? undefined : orders.error)} />
      {!orders.data && !orders.error && <Loading />}
      {orders.data && sorted.length === 0 && <Empty>No orders waiting. New orders appear here automatically.</Empty>}
      {orders.data &&
        COLUMNS.map((col) => {
          const list = sorted.filter((o) => o.status === col.status);
          if (list.length === 0) return null;
          return (
            <Section key={col.status} title={`${col.title} (${list.length})`}>
              {list.map((o) => {
                const mins = Math.max(0, Math.floor((now - new Date(o.placedAt).getTime()) / 60_000));
                const late = mins >= 15 && o.status !== "READY";
                const next = nextKitchenStatus(o.status);
                return (
                  <View key={o.id} style={late ? [styles.late, { borderColor: theme.warning }] : undefined}>
                    <Card>
                      <View style={styles.head}>
                        <T variant="title">{`#${o.number}`}</T>
                        <T variant="muted">{`${mins} min · ${o.type === "DINE_IN" ? "Dine in" : "Takeaway"}`}</T>
                      </View>
                      {o.customerName ? <T>{o.customerName}</T> : null}
                      {o.items.map((i) => (
                        <View key={i.id}>
                          <T>
                            <Text style={{ fontWeight: "700" }}>{`${i.quantity}× `}</Text>
                            {i.name}
                          </T>
                          {i.notes ? <T variant="muted" style={{ marginLeft: 22, fontStyle: "italic" }}>{i.notes}</T> : null}
                        </View>
                      ))}
                      <View style={styles.actions}>
                        {next && (
                          <View style={{ flex: 1 }}>
                            <Button title={col.action} onPress={() => void move(o, next)} />
                          </View>
                        )}
                        {canCancel && (
                          <Pressable accessibilityRole="button" onPress={() => confirmCancel(o)} style={[styles.cancel, { borderColor: theme.border }]}>
                            <T>Cancel</T>
                          </Pressable>
                        )}
                      </View>
                    </Card>
                  </View>
                );
              })}
            </Section>
          );
        })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  cancel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 16, justifyContent: "center" },
  late: { borderWidth: 2, borderRadius: 14 },
});
