import { useAuth, useClerk } from "@clerk/expo";
import { useHostedAuth } from "@clerk/expo/hosted-auth";
import { Redirect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";
import { Button, ErrorText, T, useTheme } from "@/ui";

// Lets the auth browser hand control back to the app on web builds.
WebBrowser.maybeCompleteAuthSession();

export default function SignIn() {
  const t = useTheme();
  const { isSignedIn } = useAuth();
  const { setActive } = useClerk();
  const { startHostedAuth } = useHostedAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (isSignedIn) return <Redirect href="/" />;

  // Clerk's hosted pages handle every sign-in method the dashboard enables
  // (email codes, passkeys, Google, Apple...), so the app needs no auth forms.
  async function go(mode: "sign-in" | "sign-up") {
    setBusy(true);
    setError(undefined);
    try {
      const { createdSessionId } = await startHostedAuth({ mode });
      if (createdSessionId) await setActive({ session: createdSessionId });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: t.bg }}>
      <T variant="title">LivePro</T>
      <T variant="muted">Your shifts, events and run of show, in your pocket.</T>
      <ErrorText error={error} />
      <Button title={busy ? "Opening…" : "Sign in"} onPress={() => go("sign-in")} disabled={busy} />
      <Button title="Create an account" onPress={() => go("sign-up")} disabled={busy} />
    </View>
  );
}
