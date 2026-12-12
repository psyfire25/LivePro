import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type TextStyle,
} from "react-native";

const palettes = {
  light: { bg: "#fafafa", fg: "#0f172a", muted: "#64748b", card: "#ffffff", border: "#e5e7eb", accent: "#2563eb", danger: "#b91c1c", success: "#15803d", warning: "#b45309" },
  dark: { bg: "#0b0f19", fg: "#e5e7eb", muted: "#94a3b8", card: "#0f172a", border: "#1f2937", accent: "#60a5fa", danger: "#f87171", success: "#4ade80", warning: "#fbbf24" },
};

/** The same light/dark tokens as the web app's --lp-* variables. */
export function useTheme() {
  return palettes[useColorScheme() === "dark" ? "dark" : "light"];
}

export function Screen({ children, refreshing, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  const t = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: t.bg }}
      contentContainerStyle={styles.screen}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const t = useTheme();
  const style = [styles.card, { backgroundColor: t.card, borderColor: t.border }];
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      {children}
    </Pressable>
  ) : (
    <View style={style}>{children}</View>
  );
}

export function T({ children, variant = "body", style }: { children: ReactNode; variant?: "title" | "heading" | "body" | "muted"; style?: TextStyle }) {
  const t = useTheme();
  const v = {
    title: { fontSize: 26, fontWeight: "700" as const, color: t.fg },
    heading: { fontSize: 13, fontWeight: "600" as const, color: t.muted, textTransform: "uppercase" as const, letterSpacing: 0.6 },
    body: { fontSize: 16, color: t.fg },
    muted: { fontSize: 13, color: t.muted },
  }[variant];
  return <Text style={[v, style]}>{children}</Text>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <T variant="heading">{title}</T>
      <View style={{ gap: 8 }}>{children}</View>
    </View>
  );
}

export function Button({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: t.fg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }]}
    >
      <Text style={{ color: t.bg, fontWeight: "600", fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

/** A pill that toggles between options, e.g. payment method. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, { borderColor: selected ? t.fg : t.border, backgroundColor: selected ? t.fg : "transparent" }]}
    >
      <Text style={{ color: selected ? t.bg : t.fg, fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ error }: { error?: Error | string }) {
  const t = useTheme();
  if (!error) return null;
  return <Text style={{ color: t.danger }}>{typeof error === "string" ? error : error.message}</Text>;
}

export function Loading() {
  return <ActivityIndicator style={{ marginTop: 24 }} />;
}

export function Empty({ children }: { children: ReactNode }) {
  return <T variant="muted">{children}</T>;
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 20, paddingBottom: 48 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 4 },
  section: { gap: 10 },
  button: { borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
});
