import { useAuth } from "@clerk/expo";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { useApi } from "@/api";
import { humanize } from "@/format";
import { useAsync } from "@/use-async";
import { Button, Card, Empty, ErrorText, Loading, Screen, Section, T, useTheme } from "@/ui";

export default function Workspaces() {
  const api = useApi();
  const router = useRouter();
  const { signOut } = useAuth();
  const t = useTheme();
  const ws = useAsync(() => api.workspaces.list(), [api]);
  const [sampling, setSampling] = useState(false);
  const [sampleError, setSampleError] = useState<string>();

  const trySample = async () => {
    setSampling(true);
    setSampleError(undefined);
    try {
      const w = await api.workspaces.createSample();
      router.push({ pathname: "/w/[workspaceId]", params: { workspaceId: w.id } });
      ws.reload();
    } catch (e) {
      setSampleError(e instanceof Error ? e.message : "Could not create the sample workspace.");
    } finally {
      setSampling(false);
    }
  };

  return (
    <Screen refreshing={ws.loading} onRefresh={ws.reload}>
      <Stack.Screen
        options={{
          title: "Workspaces",
          headerRight: () => (
            <Pressable onPress={() => signOut()} accessibilityRole="button">
              <Text style={{ color: t.accent }}>Sign out</Text>
            </Pressable>
          ),
        }}
      />
      <ErrorText error={ws.error} />
      {!ws.data && ws.loading && <Loading />}
      {ws.data?.length === 0 && (
        <>
          <Empty>You&apos;re not in a workspace yet. Create one on the web, or ask your manager to add you.</Empty>
          <ErrorText error={sampleError} />
          <Button title={sampling ? "Setting it up…" : "Try it with sample data"} onPress={trySample} disabled={sampling} />
        </>
      )}
      {!!ws.data?.length && (
        <Section title="Choose a workspace">
          {ws.data.map((w) => (
            <Card key={w.id} onPress={() => router.push({ pathname: "/w/[workspaceId]", params: { workspaceId: w.id } })}>
              <T>{w.name}</T>
              <T variant="muted">{humanize(w.role)}</T>
            </Card>
          ))}
        </Section>
      )}
    </Screen>
  );
}
