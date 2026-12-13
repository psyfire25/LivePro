import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";
import { Loading } from "@/ui";

export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <Loading />;
  if (!isSignedIn) return <Redirect href="/sign-in" />;
  return <Stack />;
}
