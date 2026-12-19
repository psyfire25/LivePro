"use client";

import { UserButton, useClerk } from "@clerk/nextjs";
import { Button, Input } from "@repo/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorNote, Field, Loading, PageHeader, Section } from "@/components/page";
import { useApi } from "@/lib/api";
import { useAsync } from "@/lib/use-async";

/** Your profile here, and deleting your account. */
export default function AccountPage() {
  const api = useApi();
  const { signOut } = useClerk();
  const me = useAsync(() => api.me(), [api]);
  const plan = useAsync(() => api.account.deletionPlan(), [api]);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setError(undefined);
    try {
      await api.account.remove();
      await signOut({ redirectUrl: "/" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete your account.");
      setBusy(false);
      void plan.reload();
    }
  }

  const blocked = (plan.data?.blockers.length ?? 0) > 0;
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <PageHeader
        title="Your account"
        actions={
          <div className="flex items-center gap-4">
            <Link href="/workspaces" className="text-sm underline">
              Your workspaces
            </Link>
            <UserButton />
          </div>
        }
      />
      <ErrorNote error={me.error ?? plan.error} />
      <Section title="Profile">
        {!me.data ? (
          <Loading />
        ) : (
          <dl className="grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
            <dt className="opacity-60">Name</dt>
            <dd>{me.data.name ?? "–"}</dd>
            <dt className="opacity-60">Email</dt>
            <dd>{me.data.email.endsWith("@users.invalid") ? "–" : me.data.email}</dd>
          </dl>
        )}
        <p className="mt-3 text-xs opacity-60">Change your name, email or password from the account menu: your picture, top right.</p>
      </Section>

      <section className="lp-card mb-6 border-red-300 dark:border-red-900" aria-label="Delete account">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-red-700 dark:text-red-400">Delete account</h2>
        {!plan.data ? (
          <Loading />
        ) : blocked ? (
          <div className="text-sm">
            <p className="mb-2">You&apos;re the only director of:</p>
            <ul className="mb-3 list-disc pl-5">
              {plan.data.blockers.map((w) => (
                <li key={w.id}>
                  <Link href={`/w/${w.id}/team`} className="underline">
                    {w.name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="opacity-80">Make someone else a director on its Team page, or delete the workspace in its Settings, then come back here.</p>
          </div>
        ) : (
          <>
            <div className="mb-3 space-y-2 text-sm opacity-80">
              <p>This deletes your sign-in, your profile, your shifts and notifications, and takes you out of every workspace. It can&apos;t be undone.</p>
              {plan.data.deletes.length > 0 && (
                <p>
                  These workspaces have no one else in them and will be deleted too:{" "}
                  <strong>{plan.data.deletes.map((w) => w.name).join(", ")}</strong>.
                </p>
              )}
              <p>Orders you took and finance entries you made stay with their workspace, without your name.</p>
            </div>
            <ErrorNote error={error} />
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void remove();
              }}
            >
              <Field label='Type "delete" to confirm'>
                <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
              </Field>
              <Button type="submit" variant="outline" className="border-red-400 text-red-700" disabled={confirm.trim().toLowerCase() !== "delete" || busy}>
                {busy ? "Deleting…" : "Delete my account"}
              </Button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
