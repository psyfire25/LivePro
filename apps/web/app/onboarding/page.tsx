"use client";

import { MODULES, type ModuleName } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorNote, Field, PageHeader } from "@/components/page";
import { useApi } from "@/lib/api";

export default function OnboardingPage() {
  const api = useApi();
  const router = useRouter();
  const [name, setName] = useState("");
  const [modules, setModules] = useState<ModuleName[]>(["PRODUCTION", "STAFFING"]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [sampling, setSampling] = useState(false);

  const toggle = (m: ModuleName) =>
    setModules((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give your workspace a name.");
    if (modules.length === 0) return setError("Pick at least one module.");
    setSaving(true);
    setError(undefined);
    try {
      const ws = await api.workspaces.create(name.trim(), modules);
      router.push(`/w/${ws.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the workspace.");
      setSaving(false);
    }
  }

  async function trySample() {
    setSampling(true);
    setError(undefined);
    try {
      const ws = await api.workspaces.createSample();
      router.push(`/w/${ws.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the sample workspace.");
      setSampling(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <PageHeader
        title="Set up your workspace"
        subtitle="A workspace is your company or venue. You'll be its director, and can invite your team later."
      />
      <ErrorNote error={error} />
      <section className="lp-card mb-8 flex flex-wrap items-center justify-between gap-3" aria-label="Sample data">
        <div>
          <div className="font-medium">Just looking?</div>
          <p className="text-sm opacity-70">
            Explore a sample events company: a festival with a booked line-up, budgets, shifts and a food stall&apos;s till.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={trySample} disabled={sampling || saving}>
          {sampling ? "Setting it up…" : "Try it with sample data"}
        </Button>
      </section>
      <form onSubmit={submit} className="space-y-6">
        <Field label="Workspace name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hoxton Live" autoFocus />
        </Field>

        <fieldset>
          <legend className="mb-2 text-sm font-medium opacity-80">What do you need?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {MODULES.map((m) => {
              const on = modules.includes(m.key);
              return (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => toggle(m.key)}
                  aria-pressed={on}
                  className={`lp-card text-left transition ${on ? "ring-2 ring-[var(--lp-fg)]" : "opacity-70"}`}
                >
                  <div className="font-medium">{m.label}</div>
                  <div className="mt-1 text-xs opacity-70">{m.description}</div>
                </button>
              );
            })}
          </div>
        </fieldset>

        <Button type="submit" disabled={saving}>
          {saving ? "Creating…" : "Create workspace"}
        </Button>
      </form>
    </main>
  );
}
