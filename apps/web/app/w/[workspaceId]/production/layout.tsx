import { RequireModule } from "@/components/require-module";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireModule module="PRODUCTION">{children}</RequireModule>;
}
