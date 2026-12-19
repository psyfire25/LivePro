"use client";

import { MODULES, hasMinRole, type ModuleName } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorNote, Field, PageHeader, Section, Select } from "@/components/page";
import { useRefreshWorkspace, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";

const CURRENCIES = ["GBP", "EUR", "USD", "AUD", "CAD", "NZD", "CHF", "SEK", "NOK", "DKK", "JPY", "ZAR"];

export default function SettingsPage() {
  const ws = useWorkspace();
  const isDirector = ws.role === "DIRECTOR";
  if (!hasMinRole(ws.role, "MANAGER")) {
    return <ErrorNote error="Only managers and directors can change workspace settings." />;
  }
  return (
    <>
      <PageHeader title="Settings" subtitle={`How ${ws.name} is set up.`} />
      <General />
      <Modules canEdit={isDirector} />
      {isDirector && <DangerZone />}
    </>
  );
}

function useSaver() {
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(undefined);
    setSaved(undefined);
    try {
      await fn();
      setSaved(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  };
  return { error, saved, busy, run };
}

function General() {
  const api = useApi();
  const ws = useWorkspace();
  const refresh = useRefreshWorkspace();
  const [name, setName] = useState(ws.name);
  const [currency, setCurrency] = useState(ws.currency);
  const s = useSaver();
  const currencies = CURRENCIES.includes(ws.currency) ? CURRENCIES : [ws.currency, ...CURRENCIES];
  return (
    <Section title="General">
      <form
        aria-label="General settings"
        className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          void s.run(async () => {
            await api.workspaces.update(ws.id, { name: name.trim(), currency });
            await refresh();
          }, "Saved.");
        }}
      >
        <Field label="Workspace name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required />
        </Field>
        <Field label="Currency">
          <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={s.busy}>
          Save
        </Button>
      </form>
      <p className="mt-2 text-xs opacity-60">Currency is used for Talent fees, Finance and the Traders till. Changing it doesn&apos;t convert amounts already entered.</p>
      <div className="mt-2">
        <ErrorNote error={s.error} />
        {s.saved && <p role="status" className="text-sm text-green-700 dark:text-green-400">{s.saved}</p>}
      </div>
    </Section>
  );
}

function Modules({ canEdit }: { canEdit: boolean }) {
  const api = useApi();
  const ws = useWorkspace();
  const refresh = useRefreshWorkspace();
  const [on, setOn] = useState<ModuleName[]>(ws.modules);
  const s = useSaver();
  const dirty = on.length !== ws.modules.length || on.some((m) => !ws.modules.includes(m));
  return (
    <Section title="Modules">
      <fieldset disabled={!canEdit}>
        <legend className="sr-only">Modules switched on</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {MODULES.map((m) => {
            const checked = on.includes(m.key);
            return (
              <label key={m.key} className={`flex items-start gap-3 rounded-md border p-3 text-sm ${checked ? "border-[var(--lp-fg)]" : "border-[var(--lp-border)]"}`}>
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  onChange={() => setOn((cur) => (checked ? cur.filter((x) => x !== m.key) : [...cur, m.key]))}
                />
                <span>
                  <span className="font-medium">{m.label}</span>
                  <span className="block opacity-70">{m.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {canEdit ? (
        <div className="mt-3 flex items-center gap-3">
          <Button
            disabled={!dirty || on.length === 0 || s.busy}
            onClick={() =>
              s.run(async () => {
                await api.workspaces.setModules(ws.id, on);
                await refresh();
              }, "Modules updated.")
            }
          >
            Save modules
          </Button>
          <span className="text-xs opacity-60">
            {on.length === 0 ? "Keep at least one module on." : "Switching a module off hides it but keeps its data."}
          </span>
        </div>
      ) : (
        <p className="mt-2 text-xs opacity-60">Only directors can switch modules on and off.</p>
      )}
      <div className="mt-2">
        <ErrorNote error={s.error} />
        {s.saved && <p role="status" className="text-sm text-green-700 dark:text-green-400">{s.saved}</p>}
      </div>
    </Section>
  );
}

function DangerZone() {
  const api = useApi();
  const ws = useWorkspace();
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const s = useSaver();
  return (
    <section className="lp-card mb-6 border-red-300 dark:border-red-900" aria-label="Delete workspace">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-red-700 dark:text-red-400">Delete workspace</h2>
      <p className="mb-3 text-sm opacity-80">
        This deletes {ws.name} and everything in it for everyone: events, shifts, artists, finance and the till. It can&apos;t be undone.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void s.run(async () => {
            await api.workspaces.remove(ws.id);
            router.push("/workspaces");
          }, "Deleted.");
        }}
      >
        <Field label={`Type "${ws.name}" to confirm`}>
          <Input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        </Field>
        <Button type="submit" variant="outline" className="border-red-400 text-red-700" disabled={confirm !== ws.name || s.busy}>
          Delete workspace
        </Button>
      </form>
      <ErrorNote error={s.error} />
    </section>
  );
}
