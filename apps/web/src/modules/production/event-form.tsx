"use client";

import type { EventType } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useState } from "react";
import { ErrorNote, Field, Select } from "@/components/page";
import { useApi } from "@/lib/api";
import { humanize, localInputToIso } from "@/lib/format";

const TYPES: EventType[] = ["CLUB_NIGHT", "CONCERT", "FESTIVAL", "CONFERENCE", "PRIVATE"];

export function EventForm({
  workspaceId,
  onCreated,
  onCancel,
}: {
  workspaceId: string;
  onCreated: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const api = useApi();
  const [form, setForm] = useState({ name: "", type: "CLUB_NIGHT" as EventType, startAt: "", endAt: "", location: "" });
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.startAt || !form.endAt) return setError("Name, start and end are required.");
    if (new Date(form.endAt) <= new Date(form.startAt)) return setError("The event must end after it starts.");
    setSaving(true);
    setError(undefined);
    try {
      await api.events.create({
        workspaceId,
        name: form.name,
        type: form.type,
        startAt: localInputToIso(form.startAt),
        endAt: localInputToIso(form.endAt),
        location: form.location || undefined,
      });
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the event.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="lp-card mb-6 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <ErrorNote error={error} />
      </div>
      <Field label="Name">
        <Input value={form.name} onChange={set("name")} autoFocus />
      </Field>
      <Field label="Type">
        <Select value={form.type} onChange={set("type")}>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Starts">
        <Input type="datetime-local" value={form.startAt} onChange={set("startAt")} />
      </Field>
      <Field label="Ends">
        <Input type="datetime-local" value={form.endAt} onChange={set("endAt")} />
      </Field>
      <Field label="Location (optional)">
        <Input value={form.location} onChange={set("location")} />
      </Field>
      <div className="flex items-end gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create event"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
