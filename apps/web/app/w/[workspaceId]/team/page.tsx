"use client";

import { hasMinRole, type CreatedInvite, type TeamMember, type WorkspaceRole } from "@livepro/core";
import { useAuth } from "@clerk/nextjs";
import { Button, Input } from "@repo/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Empty, ErrorNote, Field, Loading, PageHeader, Section, Select } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtDate, humanize } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

const ROLES: WorkspaceRole[] = ["STAFF", "LEAD", "MANAGER", "DIRECTOR"];
const ROLE_HELP: Record<WorkspaceRole, string> = {
  STAFF: "Sees the work and their own shifts",
  LEAD: "Runs tasks and staffing requests",
  MANAGER: "Edits events, the run of show, shifts, talent and finance; invites staff and leads",
  DIRECTOR: "Everything, including settings and who's a manager",
};

/** Roles this person may hand out: directors any, managers up to lead. */
const assignable = (mine: WorkspaceRole) => (mine === "DIRECTOR" ? ROLES : ROLES.filter((r) => !hasMinRole(r, "MANAGER")));

export default function TeamPage() {
  const api = useApi();
  const ws = useWorkspace();
  const router = useRouter();
  const { userId: me } = useAuth();
  const isManager = hasMinRole(ws.role, "MANAGER");
  const members = useAsync(() => api.team.members(ws.id), [api, ws.id]);
  const invites = useAsync(
    () => (isManager ? api.team.invites(ws.id) : Promise.resolve([])),
    [api, ws.id, isManager],
  );
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<CreatedInvite>();

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await Promise.all([members.reload(), invites.reload()]);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  const canChange = (m: TeamMember) =>
    m.userId !== me && (ws.role === "DIRECTOR" || (isManager && !hasMinRole(m.role, "MANAGER")));

  async function leave() {
    if (!window.confirm(`Leave ${ws.name}? You'll need a new invite to come back.`)) return;
    setError(undefined);
    try {
      await api.team.remove(ws.id, "me");
      router.push("/workspaces");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not leave the workspace.");
    }
  }

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="Who's in this workspace and what they can do."
        actions={
          <Button variant="ghost" onClick={leave}>
            Leave workspace
          </Button>
        }
      />
      <ErrorNote error={error ?? members.error ?? invites.error} />

      {isManager && (
        <InviteForm
          myRole={ws.role}
          onCreate={async (role, label) => {
            setError(undefined);
            try {
              setCreated(await api.team.invite(ws.id, role, label));
              await invites.reload();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Could not make the invite.");
            }
          }}
        />
      )}
      {created && <NewInvite invite={created} onDone={() => setCreated(undefined)} />}

      <Section title={`Members${members.data ? ` (${members.data.length})` : ""}`}>
        {!members.data ? (
          <Loading />
        ) : (
          <ul className="divide-y divide-[var(--lp-border)]">
            {members.data.map((m) => (
              <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {m.name ?? m.email ?? m.userId}
                    {m.userId === me && <span className="ml-2 text-xs opacity-60">(you)</span>}
                  </div>
                  <div className="text-xs opacity-60">
                    {m.name && m.email ? `${m.email} · ` : ""}joined {fmtDate(m.joinedAt)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {canChange(m) ? (
                    <>
                      <Select
                        aria-label={`Role for ${m.name ?? m.email ?? m.userId}`}
                        className="w-36"
                        value={m.role}
                        onChange={(e) => act(() => api.team.setRole(ws.id, m.userId, e.target.value as WorkspaceRole))}
                      >
                        {assignable(ws.role).map((r) => (
                          <option key={r} value={r}>
                            {humanize(r)}
                          </option>
                        ))}
                      </Select>
                      <button
                        className="text-xs text-red-600 hover:underline"
                        aria-label={`Remove ${m.name ?? m.email ?? m.userId}`}
                        onClick={() =>
                          window.confirm(`Remove ${m.name ?? m.email ?? "this person"} from ${ws.name}?`) &&
                          act(() => api.team.remove(ws.id, m.userId))
                        }
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <span className="rounded-full border border-[var(--lp-border)] px-2 py-0.5 text-xs">{humanize(m.role)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isManager && (
        <Section title="Open invites">
          {!invites.data ? (
            <Loading />
          ) : invites.data.length === 0 ? (
            <Empty>No open invites. Links you make show here until they&apos;re used or expire.</Empty>
          ) : (
            <ul className="divide-y divide-[var(--lp-border)]">
              {invites.data.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    {i.label ?? "Invite"} · {humanize(i.role)}
                    <span className="ml-2 text-xs opacity-60">expires {fmtDate(i.expiresAt)}</span>
                  </span>
                  <button
                    className="text-xs text-red-600 hover:underline"
                    aria-label={`Revoke invite ${i.label ?? ""}`.trim()}
                    onClick={() => window.confirm("Revoke this invite link?") && act(() => api.team.revokeInvite(ws.id, i.id))}
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title="Roles">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {ROLES.map((r) => (
            <div key={r}>
              <dt className="font-medium">{humanize(r)}</dt>
              <dd className="opacity-70">{ROLE_HELP[r]}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}

function InviteForm({ myRole, onCreate }: { myRole: WorkspaceRole; onCreate: (role: WorkspaceRole, label: string | null) => Promise<void> }) {
  const [role, setRole] = useState<WorkspaceRole>("STAFF");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Section title="Invite someone">
      <form
        aria-label="Invite someone"
        className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await onCreate(role, label.trim() || null);
          setLabel("");
          setBusy(false);
        }}
      >
        <Field label="Who is it for? (optional)">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Sam, sound engineer" maxLength={120} />
        </Field>
        <Field label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value as WorkspaceRole)}>
            {assignable(myRole).map((r) => (
              <option key={r} value={r}>
                {humanize(r)}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={busy}>
          {busy ? "Making link…" : "Make invite link"}
        </Button>
      </form>
      <p className="mt-2 text-xs opacity-60">Each link lets one person join and works for 7 days. Send it however you like.</p>
    </Section>
  );
}

function NewInvite({ invite, onDone }: { invite: CreatedInvite; onDone: () => void }) {
  const link = `${window.location.origin}/invite/${invite.token}`;
  const [copied, setCopied] = useState(false);
  return (
    <section role="status" className="lp-card mb-6 border-green-400">
      <div className="mb-2 font-medium">
        Invite link for {invite.label ?? "a new member"} ({humanize(invite.role)})
      </div>
      <p className="mb-3 text-sm opacity-70">Copy it now: it won&apos;t be shown again.</p>
      <div className="flex flex-wrap gap-2">
        <Input readOnly value={link} aria-label="Invite link" className="min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.target.select()} />
        <Button
          type="button"
          onClick={async () => {
            await navigator.clipboard?.writeText(link).catch(() => {});
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Done
        </Button>
      </div>
    </section>
  );
}
