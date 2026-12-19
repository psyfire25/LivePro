"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorNote, Loading, PageHeader } from "@/components/page";
import { useApi } from "@/lib/api";
import { humanize } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

export default function WorkspacesPage() {
  const api = useApi();
  const router = useRouter();
  const { data, error, loading } = useAsync(() => api.workspaces.list(), [api]);

  // New users go straight to onboarding; people with one workspace skip the picker.
  useEffect(() => {
    if (!data) return;
    if (data.length === 0) router.replace("/onboarding");
    else if (data.length === 1) router.replace(`/w/${data[0]!.id}`);
  }, [data, router]);

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <PageHeader title="Your workspaces" actions={
          <>
            <Link href="/onboarding" className="text-sm underline">New workspace</Link>
            <Link href="/account" className="text-sm underline">Account</Link>
          </>
        } />
      <ErrorNote error={error} />
      {loading && <Loading />}
      <ul className="space-y-3">
        {data?.map((ws) => (
          <li key={ws.id}>
            <Link href={`/w/${ws.id}`} className="lp-card block no-underline">
              <div className="font-medium">{ws.name}</div>
              <div className="mt-1 text-xs opacity-60">
                {humanize(ws.role)} · {ws.modules.map(humanize).join(", ") || "No modules"}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
