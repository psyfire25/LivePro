import type { TaskStatus } from "@livepro/core";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useApi } from "@/api";
import { fmtTime, humanize } from "@/format";
import { useAsync } from "@/use-async";
import { Card, Empty, ErrorText, Loading, Screen, Section, T, useTheme } from "@/ui";

export default function EventScreen() {
  const { eventId } = useLocalSearchParams<{ workspaceId: string; eventId: string }>();
  const api = useApi();
  const t = useTheme();
  const ev = useAsync(() => api.events.get(eventId), [api, eventId]);
  const [error, setError] = useState<string>();

  async function toggle(taskId: string, status: TaskStatus) {
    setError(undefined);
    try {
      await api.tasks.setStatus(eventId, taskId, status === "DONE" ? "TODO" : "DONE");
      await ev.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the task.");
    }
  }

  const e = ev.data;
  const stage = (id: string | null) => e?.stages.find((s) => s.id === id)?.name;

  return (
    <Screen refreshing={ev.loading} onRefresh={ev.reload}>
      <Stack.Screen options={{ title: e?.name ?? "" }} />
      <ErrorText error={ev.error ?? error} />
      {!e && ev.loading && <Loading />}
      {e && (
        <>
          <Section title="Run of show">
            {e.scheduleItems.length === 0 ? <Empty>Nothing scheduled yet.</Empty> : e.scheduleItems.map((s) => (
              <Card key={s.id}>
                <T variant="muted">{fmtTime(s.startAt)}–{fmtTime(s.endAt)} · {stage(s.stageId) ?? "General"}</T>
                <T>{s.title}{s.artist && !s.title.toLowerCase().includes(s.artist.toLowerCase()) ? ` (${s.artist})` : ""}</T>
              </Card>
            ))}
          </Section>
          <Section title="Tasks">
            {e.tasks.length === 0 ? <Empty>No tasks.</Empty> : e.tasks.map((task) => (
              <Pressable key={task.id} onPress={() => toggle(task.id, task.status)} accessibilityRole="checkbox" accessibilityState={{ checked: task.status === "DONE" }}>
                <Card>
                  <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                    <T style={{ color: task.status === "DONE" ? t.accent : t.muted }}>{task.status === "DONE" ? "☑" : "☐"}</T>
                    <View style={{ flex: 1 }}>
                      <T style={task.status === "DONE" ? { textDecorationLine: "line-through", color: t.muted } : undefined}>{task.title}</T>
                      <T variant="muted">{humanize(task.priority)}{task.stageId ? ` · ${stage(task.stageId)}` : ""}</T>
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))}
          </Section>
        </>
      )}
    </Screen>
  );
}
