import { useAuth } from "@clerk/expo";
import { Stack } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { useApi } from "@/api";
import { useAsync } from "@/use-async";
import { Button, Card, ErrorText, Loading, Screen, Section, T } from "@/ui";

/** Profile, sign out and account deletion (required by both app stores). */
export default function Account() {
  const api = useApi();
  const { signOut } = useAuth();
  const me = useAsync(() => api.me(), [api]);
  const plan = useAsync(() => api.account.deletionPlan(), [api]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await api.account.remove();
      await signOut();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete your account.");
      setBusy(false);
      plan.reload();
    }
  };

  const confirm = () => {
    const extra = plan.data?.deletes.length
      ? `\n\nThese workspaces have no one else in them and will be deleted too: ${plan.data.deletes.map((w) => w.name).join(", ")}.`
      : "";
    Alert.alert(
      "Delete your account?",
      `This deletes your sign-in, profile, shifts and notifications, and takes you out of every workspace. It can't be undone.${extra}`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void remove() },
      ],
    );
  };

  const blockers = plan.data?.blockers ?? [];
  const email = me.data?.email.endsWith("@users.invalid") ? undefined : me.data?.email;
  return (
    <Screen refreshing={me.loading || plan.loading} onRefresh={() => { me.reload(); plan.reload(); }}>
      <Stack.Screen options={{ title: "Account" }} />
      <ErrorText error={me.error ?? plan.error} />
      <Section title="Profile">
        {!me.data ? (
          <Loading />
        ) : (
          <Card>
            <T>{me.data.name ?? email ?? "Signed in"}</T>
            {!!me.data.name && !!email && <T variant="muted">{email}</T>}
          </Card>
        )}
        <Button title="Sign out" onPress={() => void signOut()} />
      </Section>
      <Section title="Delete account">
        {!plan.data ? (
          <Loading />
        ) : blockers.length ? (
          <Card>
            <T>You&apos;re the only director of {blockers.map((w) => w.name).join(", ")}.</T>
            <T variant="muted">Make someone else a director, or delete the workspace, on the web first.</T>
          </Card>
        ) : (
          <>
            <T variant="muted">Orders you took and finance entries you made stay with their workspace, without your name.</T>
            <ErrorText error={error} />
            <Button title={busy ? "Deleting…" : "Delete my account"} onPress={confirm} disabled={busy} />
          </>
        )}
      </Section>
    </Screen>
  );
}
