"use client";

import type { Event, EventType } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useState } from "react";
import { ErrorNote, Field, Select } from "@/components/page";
import { useApi } from "@/lib/api";
import { humanize, isoToLocalInput, localInputToIso } from "@/lib/format";

const TYPES: EventType[] = ["CLUB_NIGHT", "CONCERT", "FESTIVAL", "CONFERENCE", "PRIVATE"];

/** Creates an event, or edits `initial` when given. */
export function EventForm({
  workspaceId,
  initial,
  onSaved,
  onCancel,
}: {
  workspaceId: string;
  initial?: Event;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
}) {
  const api = useApi();
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    type: initial?.type ?? ("CLUB_NIGHT" as EventType),
    startAt: initial ? isoToLocalInput(initial.startAt) : "",
    endAt: initial ? isoToLocalInput(initial.endAt) : "",
    location: initial?.location ?? "",
  });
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
      const fields = {
        name: form.name.trim(),
        type: form.type,
        startAt: localInputToIso(form.startAt),
        endAt: localInputToIso(form.endAt),
        location: form.location.trim() || null,
      };
      if (initial) await api.events.update(initial.id, fields);
      else await api.events.create({ ...fields, workspaceId });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the event.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} aria-label={initial ? "Edit event" : "New event"} className="lp-card mb-6 grid gap-4 sm:grid-cols-2">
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
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : initial ? "Save" : "Create event"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
