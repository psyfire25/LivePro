import type { Event } from "@livepro/core";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useApi } from "@/api";
import { fmtSlot } from "@/format";
import { useAsync } from "@/use-async";
import { Card, Empty, ErrorText, Loading, Screen, Section, T } from "@/ui";

export default function WorkspaceHome() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId: string }>();
  const api = useApi();
  const router = useRouter();

  const data = useAsync(async () => {
    const ws = await api.workspaces.get(workspaceId);
    const [shifts, events] = await Promise.all([
      ws.modules.includes("STAFFING") ? api.staffing.myShifts() : [],
      ws.modules.includes("PRODUCTION") ? api.events.list(workspaceId) : ([] as Event[]),
    ]);
    const now = Date.now();
    return {
      ws,
      shifts: shifts.filter((s) => new Date(s.endAt).getTime() >= now && (!s.event || s.event.workspaceId === workspaceId)),
      events: events.filter((e) => new Date(e.endAt).getTime() >= now),
    };
  }, [api, workspaceId]);

  const d = data.data;
  return (
    <Screen refreshing={data.loading} onRefresh={data.reload}>
      <Stack.Screen options={{ title: d?.ws.name ?? "" }} />
      <ErrorText error={data.error} />
      {!d && data.loading && <Loading />}
      {d?.ws.modules.includes("TRADERS") && (
        <Section title="Traders">
          <Card onPress={() => router.push({ pathname: "/w/[workspaceId]/traders", params: { workspaceId } })}>
            <T>Till</T>
            <T variant="muted">Take orders, even with no signal</T>
          </Card>
          <Card onPress={() => router.push({ pathname: "/w/[workspaceId]/traders/kitchen", params: { workspaceId } })}>
            <T>Kitchen</T>
            <T variant="muted">Orders waiting to be made</T>
          </Card>
        </Section>
      )}
      {d?.ws.modules.includes("STAFFING") && (
        <Section title="My shifts">
          {d.shifts.length === 0 ? <Empty>No upcoming shifts.</Empty> : d.shifts.map((s) => (
            <Card key={s.id}>
              <T>{s.role}{s.event ? ` · ${s.event.name}` : ""}</T>
              <T variant="muted">{fmtSlot(s.startAt, s.endAt)}</T>
              {s.notes ? <T variant="muted">{s.notes}</T> : null}
            </Card>
          ))}
        </Section>
      )}
      {d?.ws.modules.includes("PRODUCTION") && (
        <Section title="Upcoming events">
          {d.events.length === 0 ? <Empty>No upcoming events.</Empty> : d.events.map((e) => (
            <Card key={e.id} onPress={() => router.push({ pathname: "/w/[workspaceId]/events/[eventId]", params: { workspaceId, eventId: e.id } })}>
              <T>{e.name}</T>
              <T variant="muted">{fmtSlot(e.startAt, e.endAt)}{e.location ? ` · ${e.location}` : ""}</T>
            </Card>
          ))}
        </Section>
      )}
    </Screen>
  );
}
