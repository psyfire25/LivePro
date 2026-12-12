import {
  addToCart,
  cartCount,
  cartToOrder,
  cartTotal,
  setLineQuantity,
  type CartLine,
  type OrderType,
  type PaymentMethod,
  type SyncResult,
} from "@livepro/core";
import { randomUUID } from "expo-crypto";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTraders } from "@/traders";
import { useAsync } from "@/use-async";
import { Button, Chip, Empty, ErrorText, Loading, T, useTheme } from "@/ui";

const PAYMENTS: { key: PaymentMethod; label: string }[] = [
  { key: "CARD", label: "Card" },
  { key: "CONTACTLESS", label: "Contactless" },
  { key: "CASH", label: "Cash" },
  { key: "OTHER", label: "Other" },
];

type Notice = { kind: "ok" | "warn" | "error"; text: string };

export default function Till() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId: string }>();
  const { t, money, outbox } = useTraders(workspaceId);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const menu = useAsync(() => t.menu(), [t]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<PaymentMethod>("CARD");
  const [type, setType] = useState<OrderType>("TAKEAWAY");
  const [customer, setCustomer] = useState("");
  const [category, setCategory] = useState("all");
  const [queue, setQueue] = useState({ pending: 0, rejected: 0 });
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);

  const refreshQueue = useCallback(async () => {
    const s = await outbox.read();
    setQueue({ pending: s.pending.length, rejected: s.rejected.length });
  }, [outbox]);

  const flush = useCallback(async () => {
    const r = await outbox.flush();
    await refreshQueue();
    return r;
  }, [outbox, refreshQueue]);

  // Retry queued orders on open, when the app comes back to the front, and every 15 seconds.
  useEffect(() => {
    void flush();
    const sub = AppState.addEventListener("change", (s) => s === "active" && void flush());
    const timer = setInterval(() => void flush(), 15_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [flush]);

  const items = useMemo(
    () => (menu.data?.items ?? []).filter((i) => category === "all" || i.categoryId === category),
    [menu.data, category],
  );

  async function charge() {
    if (cart.length === 0 || busy) return;
    setBusy(true);
    const total = cartTotal(cart);
    const order = cartToOrder(cart, { id: randomUUID(), payment, type, customerName: customer });
    try {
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
          resolve(undefined);
        });
      });
      if (result && result.status !== "rejected") setNotice({ kind: "ok", text: `Order #${result.number} · ${money(total)}` });
      else if (result) setNotice({ kind: "error", text: `Order refused: ${result.error}` });
      else setNotice({ kind: "warn", text: "Saved offline. It will be sent when you're back online." });
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  if (menu.error) return <View style={[styles.fill, { backgroundColor: theme.bg, padding: 16 }]}><ErrorText error={menu.error} /></View>;
  if (!menu.data) return <Loading />;

  const count = cartCount(cart);
  const noticeColor = notice?.kind === "ok" ? theme.success : notice?.kind === "warn" ? theme.warning : theme.danger;

  return (
    <View style={[styles.fill, { backgroundColor: theme.bg }]}>
      <Stack.Screen
        options={{
          title: "Till",
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/w/[workspaceId]/traders/kitchen", params: { workspaceId } })}>
              <Text style={{ color: theme.accent, fontSize: 16 }}>Kitchen</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {menu.data.items.length === 0 && <Empty>The menu is empty. A manager can add items on the web.</Empty>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {[{ id: "all", name: "All" }, ...menu.data.categories].map((c) => (
            <Chip key={c.id} label={c.name} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </ScrollView>
        <View style={styles.grid}>
          {items.map((i) => (
            <Pressable
              key={i.id}
              disabled={!i.available}
              accessibilityRole="button"
              accessibilityLabel={`${i.name}, ${i.available ? money(i.priceMinor) : "sold out"}`}
              onPress={() => setCart((c) => addToCart(c, i))}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: theme.card, borderColor: theme.border, opacity: !i.available ? 0.4 : pressed ? 0.7 : 1 },
              ]}
            >
              <T>{i.name}</T>
              <T variant="muted">{i.available ? money(i.priceMinor) : "Sold out"}</T>
            </Pressable>
          ))}
        </View>

        {cart.length > 0 && (
          <View style={{ gap: 8 }}>
            <T variant="heading">{`Order (${count})`}</T>
            {cart.map((l, idx) => (
              <View key={`${l.menuItemId}-${idx}`} style={styles.line}>
                <T style={{ flex: 1 }}>{l.name}</T>
                <Step label={`One less ${l.name}`} text="−" onPress={() => setCart((c) => setLineQuantity(c, idx, l.quantity - 1))} />
                <T style={{ minWidth: 24, textAlign: "center" }}>{String(l.quantity)}</T>
                <Step label={`One more ${l.name}`} text="+" onPress={() => setCart((c) => setLineQuantity(c, idx, l.quantity + 1))} />
                <T style={{ minWidth: 72, textAlign: "right" }}>{money(l.unitPriceMinor * l.quantity)}</T>
              </View>
            ))}
            <TextInput
              value={customer}
              onChangeText={setCustomer}
              placeholder="Customer name (optional)"
              placeholderTextColor={theme.muted}
              style={[styles.input, { color: theme.fg, borderColor: theme.border, backgroundColor: theme.card }]}
            />
            <View style={styles.row}>
              <Chip label="Takeaway" selected={type === "TAKEAWAY"} onPress={() => setType("TAKEAWAY")} />
              <Chip label="Dine in" selected={type === "DINE_IN"} onPress={() => setType("DINE_IN")} />
            </View>
            <View style={styles.row}>
              {PAYMENTS.map((p) => (
                <Chip key={p.key} label={p.label} selected={payment === p.key} onPress={() => setPayment(p.key)} />
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={() => setCart([])}>
              <T variant="muted" style={{ textAlign: "center", paddingVertical: 6 }}>Clear order</T>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { borderColor: theme.border, backgroundColor: theme.card, paddingBottom: 12 + insets.bottom }]}>
        {notice && (
          <Pressable accessibilityRole="button" accessibilityHint="Dismiss" onPress={() => setNotice(undefined)}>
            <Text style={{ color: noticeColor, fontWeight: "600" }}>{notice.text}</Text>
          </Pressable>
        )}
        {(queue.pending > 0 || queue.rejected > 0) && (
          <Pressable accessibilityRole="button" onPress={() => void flush()}>
            <T variant="muted">
              {[queue.pending > 0 && `${queue.pending} waiting to send · tap to retry`, queue.rejected > 0 && `${queue.rejected} refused (see the web till)`]
                .filter(Boolean)
                .join(" · ")}
            </T>
          </Pressable>
        )}
        <Button title={`Charge ${money(cartTotal(cart))}`} onPress={() => void charge()} disabled={cart.length === 0 || busy} />
      </View>
    </View>
  );
}

function Step({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={[styles.step, { borderColor: theme.border }]}
    >
      <T>{text}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { flexBasis: "47%", flexGrow: 1, minHeight: 80, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 4, justifyContent: "space-between" },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: { width: 32, height: 32, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, padding: 12, gap: 8 },
});
