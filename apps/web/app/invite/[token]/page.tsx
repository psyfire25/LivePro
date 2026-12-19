"use client";

import { Button } from "@repo/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorNote, Loading, PageHeader } from "@/components/page";
import { useApi } from "@/lib/api";
import { humanize } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

/** Where an invite link lands, once signed in. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const api = useApi();
  const router = useRouter();
  const preview = useAsync(() => api.team.previewInvite(token), [api, token]);
  const [error, setError] = useState<string>();
  const [joining, setJoining] = useState(false);

  async function join() {
    setJoining(true);
    setError(undefined);
    try {
      const res = await api.team.acceptInvite(token);
      router.push(`/w/${res.workspaceId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join.");
      setJoining(false);
      void preview.reload();
    }
  }

  const p = preview.data;
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      {preview.error ? (
        <>
          <PageHeader title="This invite link doesn't work" subtitle="It may have been mistyped or revoked. Ask whoever sent it for a new one." />
          <Link href="/workspaces" className="text-sm underline">
            Go to your workspaces
          </Link>
        </>
      ) : !p ? (
        <Loading />
      ) : (
        <>
          <PageHeader
            title={`Join ${p.workspace.name}`}
            subtitle={`${p.invitedBy ? `${p.invitedBy} invited you` : "You've been invited"} to join as ${humanize(p.role).toLowerCase()}.`}
          />
          <ErrorNote error={error} />
          {p.status === "open" && (
            <Button onClick={join} disabled={joining}>
              {joining ? "Joining…" : `Join ${p.workspace.name}`}
            </Button>
          )}
          {p.status === "member" && (
            <p className="text-sm">
              You&apos;re already in this workspace.{" "}
              <Link href={`/w/${p.workspace.id}`} className="underline">
                Open it
              </Link>
            </p>
          )}
          {(p.status === "used" || p.status === "expired") && (
            <p className="text-sm opacity-80">
              This link has {p.status === "used" ? "already been used" : "expired"}. Ask whoever sent it for a new one.
            </p>
          )}
        </>
      )}
    </main>
  );
}
