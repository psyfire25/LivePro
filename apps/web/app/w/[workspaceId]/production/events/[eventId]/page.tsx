"use client";

import type { ScheduleKind, TaskPriority, TaskStatus } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Empty, ErrorNote, Field, Loading, PageHeader, Section, Select } from "@/components/page";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtRange, fmtTime, humanize, localInputToIso } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];
const PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const KINDS: ScheduleKind[] = ["DOORS", "PERFORMANCE", "CHANGEOVER", "CURFEW", "NOTE"];

export default function EventPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const ws = useWorkspace();
  const api = useApi();
  const isLead = useCan("LEAD");
  const isManager = useCan("MANAGER");
  const ev = useAsync(() => api.events.get(eventId), [api, eventId]);
  const [error, setError] = useState<string>();

  // Runs a mutation, surfaces its error and refreshes the event.
  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await ev.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (ev.error) return <ErrorNote error={ev.error} />;
  if (!ev.data) return <Loading />;
  const e = ev.data;
  const stageName = (id: string | null) => e.stages.find((s) => s.id === id)?.name ?? "General";

  return (
    <>
      <Link href={`/w/${ws.id}/production`} className="text-sm opacity-70 hover:underline">← Events</Link>
      <PageHeader
        title={e.name}
        subtitle={`${humanize(e.type)} · ${fmtRange(e.startAt, e.endAt)}${e.location ? ` · ${e.location}` : ""}`}
        actions={<Link href={`/w/${ws.id}/production/events/${e.id}/gantt`}><Button variant="outline">Timeline</Button></Link>}
      />
      <ErrorNote error={error} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Stages">
          {e.stages.length === 0 ? <Empty>No stages yet.</Empty> : (
            <ul className="mb-3 space-y-1 text-sm">{e.stages.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
          )}
          {isManager && <InlineAdd placeholder="Add a stage" onAdd={(name) => act(() => api.stages.create(e.id, name))} />}
        </Section>

        <div className="lg:col-span-2">
          <Section title="Tasks">
            {isLead && <TaskForm stages={e.stages} onSubmit={(input) => act(() => api.tasks.create(e.id, input))} />}
            {e.tasks.length === 0 ? <Empty>No tasks yet.</Empty> : (
              <ul className="divide-y divide-[var(--lp-border)]">
                {e.tasks.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <div className={t.status === "DONE" ? "line-through opacity-60" : "font-medium"}>{t.title}</div>
                      <div className="text-xs opacity-60">{humanize(t.priority)} priority{t.stageId ? ` · ${stageName(t.stageId)}` : ""}</div>
                    </div>
                    <Select
                      aria-label={`Status of ${t.title}`}
                      className="w-36"
                      value={t.status}
                      onChange={(x) => act(() => api.tasks.setStatus(e.id, t.id, x.target.value as TaskStatus))}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                    </Select>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>

      <Section title="Run of show">
        {isManager && <ScheduleForm stages={e.stages} onSubmit={(input) => act(() => api.schedule.create(e.id, input))} />}
        {e.scheduleItems.length === 0 ? <Empty>Nothing scheduled yet.</Empty> : (
          <table className="w-full text-left text-sm">
            <thead><tr className="opacity-60"><th className="py-1">Time</th><th>What</th><th>Stage</th><th /></tr></thead>
            <tbody>
              {e.scheduleItems.map((s) => (
                <tr key={s.id} className="border-t border-[var(--lp-border)]">
                  <td className="py-2 whitespace-nowrap">{fmtTime(s.startAt)}–{fmtTime(s.endAt)}</td>
                  <td>{s.title}{s.artist ? ` (${s.artist})` : ""} <span className="text-xs opacity-60">{humanize(s.kind)}</span></td>
                  <td>{stageName(s.stageId)}</td>
                  <td className="text-right">
                    {isManager && (
                      <button className="text-xs text-red-600 hover:underline" onClick={() => act(() => api.schedule.remove(e.id, s.id))}>
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}

function InlineAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => Promise<boolean> }) {
  const [v, setV] = useState("");
  return (
    <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (v.trim() && (await onAdd(v.trim()))) setV(""); }}>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />
      <Button type="submit" variant="outline">Add</Button>
    </form>
  );
}

type StageOpt = { id: string; name: string };

function StageSelect({ stages, value, onChange }: { stages: StageOpt[]; value: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">General</option>
      {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </Select>
  );
}

function TaskForm({ stages, onSubmit }: { stages: StageOpt[]; onSubmit: (i: { title: string; priority: TaskPriority; stageId?: string }) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [stageId, setStageId] = useState("");
  return (
    <form
      className="mb-4 grid gap-2 sm:grid-cols-[1fr_9rem_9rem_auto]"
      onSubmit={async (e) => {
        e.preventDefault();
        if (title.trim() && (await onSubmit({ title: title.trim(), priority, stageId: stageId || undefined }))) setTitle("");
      }}
    >
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task" />
      <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
        {PRIORITIES.map((p) => <option key={p} value={p}>{humanize(p)}</option>)}
      </Select>
      <StageSelect stages={stages} value={stageId} onChange={setStageId} />
      <Button type="submit" variant="outline">Add</Button>
    </form>
  );
}

function ScheduleForm({ stages, onSubmit }: {
  stages: StageOpt[];
  onSubmit: (i: { title: string; kind: ScheduleKind; startAt: string; endAt: string; stageId?: string; artist?: string }) => Promise<boolean>;
}) {
  const empty = { title: "", kind: "PERFORMANCE" as ScheduleKind, startAt: "", endAt: "", stageId: "", artist: "" };
  const [f, setF] = useState(empty);
  return (
    <form
      className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!f.title || !f.startAt || !f.endAt) return;
        const ok = await onSubmit({
          title: f.title, kind: f.kind, startAt: localInputToIso(f.startAt), endAt: localInputToIso(f.endAt),
          stageId: f.stageId || undefined, artist: f.artist || undefined,
        });
        if (ok) setF(empty);
      }}
    >
      <Field label="What"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Kind">
        <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ScheduleKind })}>
          {KINDS.map((k) => <option key={k} value={k}>{humanize(k)}</option>)}
        </Select>
      </Field>
      <Field label="From"><Input type="datetime-local" value={f.startAt} onChange={(e) => setF({ ...f, startAt: e.target.value })} /></Field>
      <Field label="To"><Input type="datetime-local" value={f.endAt} onChange={(e) => setF({ ...f, endAt: e.target.value })} /></Field>
      <Field label="Stage"><StageSelect stages={stages} value={f.stageId} onChange={(v) => setF({ ...f, stageId: v })} /></Field>
      <div className="flex items-end"><Button type="submit" variant="outline">Add to schedule</Button></div>
    </form>
  );
}
