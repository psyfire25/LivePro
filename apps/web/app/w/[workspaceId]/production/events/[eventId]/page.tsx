"use client";

import type { ScheduleItem, ScheduleKind, Stage, Task, TaskPriority, TaskStatus } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { Empty, ErrorNote, Field, Loading, PageHeader, Section, Select } from "@/components/page";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { differentDays, fmtDate, fmtDay, fmtRange, fmtTime, humanize, isoToLocalInput, localInputToIso } from "@/lib/format";
import { EventForm } from "@/modules/production/event-form";
import { useAsync } from "@/lib/use-async";

const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "BLOCKED", "DONE"];
const PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const KINDS: ScheduleKind[] = ["DOORS", "PERFORMANCE", "CHANGEOVER", "CURFEW", "NOTE"];

// Open work first (most urgent, then soonest due), finished work last.
const STATUS_ORDER: Record<TaskStatus, number> = { BLOCKED: 0, IN_PROGRESS: 1, TODO: 2, DONE: 3 };
const PRIORITY_ORDER: Record<TaskPriority, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
function byUrgency(
  a: { status: TaskStatus; priority: TaskPriority; dueAt?: string | null },
  b: { status: TaskStatus; priority: TaskPriority; dueAt?: string | null },
) {
  const done = Number(a.status === "DONE") - Number(b.status === "DONE");
  if (done) return done;
  return (
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999")
  );
}

export default function EventPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const ws = useWorkspace();
  const api = useApi();
  const isLead = useCan("LEAD");
  const isManager = useCan("MANAGER");
  const isDirector = useCan("DIRECTOR");
  const router = useRouter();
  const [editingEvent, setEditingEvent] = useState(false);
  const [editing, setEditing] = useState<string>();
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
  const tasks = [...e.tasks].sort(byUrgency);
  const multiDay = differentDays(e.startAt, e.endAt);

  return (
    <>
      <Link href={`/w/${ws.id}/production`} className="text-sm opacity-70 hover:underline">← Events</Link>
      <PageHeader
        title={e.name}
        subtitle={`${humanize(e.type)} · ${fmtRange(e.startAt, e.endAt)}${e.location ? ` · ${e.location}` : ""}`}
        actions={
          <>
            <Link href={`/w/${ws.id}/production/events/${e.id}/gantt`}><Button variant="outline">Timeline</Button></Link>
            {isManager && !editingEvent && <Button variant="outline" onClick={() => setEditingEvent(true)}>Edit</Button>}
          </>
        }
      />
      <ErrorNote error={error} />
      {editingEvent && (
        <EventForm
          workspaceId={ws.id}
          initial={e}
          onCancel={() => setEditingEvent(false)}
          onSaved={async () => {
            setEditingEvent(false);
            await ev.reload();
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Stages">
          {e.stages.length === 0 ? <Empty>No stages yet.</Empty> : (
            <ul className="mb-3 space-y-2 text-sm">
              {e.stages.map((s) =>
                editing === s.id ? (
                  <li key={s.id}>
                    <StageEditor
                      stage={s}
                      onCancel={() => setEditing(undefined)}
                      onSave={async (v) => {
                        if (await act(() => api.stages.update(e.id, s.id, v))) setEditing(undefined);
                      }}
                    />
                  </li>
                ) : (
                  <li key={s.id} className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">{s.name}</div>
                      {s.notes && <div className="text-xs opacity-60">{s.notes}</div>}
                    </div>
                    {isManager && (
                      <RowActions
                        name={s.name}
                        onEdit={() => setEditing(s.id)}
                        onDelete={() =>
                          window.confirm(`Delete ${s.name}? Its tasks and sets stay on the event with no stage.`) &&
                          act(() => api.stages.remove(e.id, s.id))
                        }
                      />
                    )}
                  </li>
                ),
              )}
            </ul>
          )}
          {isManager && <InlineAdd placeholder="Add a stage" onAdd={(name) => act(() => api.stages.create(e.id, name))} />}
        </Section>

        <div className="lg:col-span-2">
          <Section title="Tasks">
            {isLead && <TaskForm stages={e.stages} onSubmit={(input) => act(() => api.tasks.create(e.id, input))} />}
            {tasks.length === 0 ? <Empty>No tasks yet.</Empty> : (
              <ul className="divide-y divide-[var(--lp-border)]">
                {tasks.map((t) => editing === t.id ? (
                  <li key={t.id} className="py-2">
                    <TaskEditor
                      task={t}
                      stages={e.stages}
                      onCancel={() => setEditing(undefined)}
                      onSave={async (v) => {
                        if (await act(() => api.tasks.update(e.id, t.id, v))) setEditing(undefined);
                      }}
                    />
                  </li>
                ) : (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className={t.status === "DONE" ? "line-through opacity-60" : "font-medium"}>{t.title}</div>
                      <div className="text-xs opacity-60">
                        {humanize(t.priority)} priority{t.stageId ? ` · ${stageName(t.stageId)}` : ""}
                        {t.dueAt && t.status !== "DONE" ? ` · due ${fmtDate(t.dueAt)}` : ""}
                      </div>
                      {t.description && <div className="mt-0.5 whitespace-pre-line text-xs opacity-80">{t.description}</div>}
                    </div>
                    <Select
                      aria-label={`Status of ${t.title}`}
                      className="w-36"
                      value={t.status}
                      onChange={(x) => act(() => api.tasks.setStatus(e.id, t.id, x.target.value as TaskStatus))}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                    </Select>
                    {isLead && (
                      <RowActions
                        name={t.title}
                        onEdit={() => setEditing(t.id)}
                        onDelete={() => window.confirm(`Delete "${t.title}"?`) && act(() => api.tasks.remove(e.id, t.id))}
                      />
                    )}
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
              {e.scheduleItems.map((s, i) => (
                <Fragment key={s.id}>
                  {multiDay && (i === 0 || differentDays(e.scheduleItems[i - 1]!.startAt, s.startAt)) && (
                    <tr><th colSpan={4} className="pt-4 pb-1 text-xs font-semibold uppercase tracking-wide opacity-60">{fmtDay(s.startAt)}</th></tr>
                  )}
                  {editing === s.id ? (
                    <tr className="border-t border-[var(--lp-border)]">
                      <td colSpan={4} className="py-2">
                        <ScheduleForm
                          stages={e.stages}
                          initial={s}
                          onCancel={() => setEditing(undefined)}
                          onSubmit={async (input) => {
                            const ok = await act(() => api.schedule.update(e.id, s.id, input));
                            if (ok) setEditing(undefined);
                            return ok;
                          }}
                        />
                      </td>
                    </tr>
                  ) : (
                  <tr className="border-t border-[var(--lp-border)]">
                    <td className="py-2 whitespace-nowrap">{fmtTime(s.startAt)}–{fmtTime(s.endAt)}</td>
                    <td>
                      {s.title}
                      {s.artist && !s.title.toLowerCase().includes(s.artist.toLowerCase()) ? ` (${s.artist})` : ""}{" "}
                      <span className="text-xs opacity-60">{humanize(s.kind)}</span>
                    </td>
                    <td>{stageName(s.stageId)}</td>
                    <td className="text-right">
                      {s.bookingId ? (
                        ws.modules.includes("TALENT") && (
                          <Link className="text-xs underline opacity-70" href={`/w/${ws.id}/talent`}>From Talent</Link>
                        )
                      ) : isManager && (
                        <RowActions
                          name={s.title}
                          onEdit={() => setEditing(s.id)}
                          onDelete={() => window.confirm(`Remove "${s.title}" from the run of show?`) && act(() => api.schedule.remove(e.id, s.id))}
                        />
                      )}
                    </td>
                  </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {isDirector && (
        <div className="text-right">
          <button
            className="text-sm text-red-600 hover:underline"
            onClick={async () => {
              if (!window.confirm(`Delete ${e.name}? Its stages, tasks, run of show, shifts, staffing requests, bookings and budget go too. Entries in Finance stay.`)) return;
              try {
                await api.events.remove(e.id);
                router.push(`/w/${ws.id}/production`);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Could not delete the event.");
              }
            }}
          >
            Delete event
          </button>
        </div>
      )}
    </>
  );
}

function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span className="flex shrink-0 gap-3 text-xs">
      <button className="opacity-70 hover:underline hover:opacity-100" onClick={onEdit} aria-label={`Edit ${name}`}>Edit</button>
      <button className="text-red-600 hover:underline" onClick={onDelete} aria-label={`Delete ${name}`}>Delete</button>
    </span>
  );
}

function StageEditor({ stage, onSave, onCancel }: { stage: Stage; onSave: (v: { name: string; notes: string | null }) => void; onCancel: () => void }) {
  const [name, setName] = useState(stage.name);
  const [notes, setNotes] = useState(stage.notes ?? "");
  return (
    <form
      className="grid gap-2"
      aria-label={`Edit ${stage.name}`}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (name.trim()) onSave({ name: name.trim(), notes: notes.trim() || null });
      }}
    >
      <Field label="Name"><Input value={name} onChange={(x) => setName(x.target.value)} autoFocus /></Field>
      <Field label="Notes"><Input value={notes} onChange={(x) => setNotes(x.target.value)} /></Field>
      <div className="flex gap-2">
        <Button type="submit" className="h-8">Save</Button>
        <Button type="button" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

function TaskEditor({ task, stages, onSave, onCancel }: {
  task: Task;
  stages: StageOpt[];
  onSave: (v: { title: string; description: string | null; priority: TaskPriority; stageId: string | null; dueAt: string | null }) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    title: task.title,
    description: task.description ?? "",
    priority: task.priority,
    stageId: task.stageId ?? "",
    due: task.dueAt ? isoToLocalInput(task.dueAt).slice(0, 10) : "",
  });
  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      aria-label={`Edit ${task.title}`}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!f.title.trim()) return;
        onSave({
          title: f.title.trim(),
          description: f.description.trim() || null,
          priority: f.priority,
          stageId: f.stageId || null,
          dueAt: f.due ? new Date(`${f.due}T17:00:00`).toISOString() : null,
        });
      }}
    >
      <div className="sm:col-span-2"><Field label="Task"><Input value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} autoFocus /></Field></div>
      <Field label="Priority">
        <Select value={f.priority} onChange={(x) => setF({ ...f, priority: x.target.value as TaskPriority })}>
          {PRIORITIES.map((p) => <option key={p} value={p}>{humanize(p)}</option>)}
        </Select>
      </Field>
      <Field label="Due"><Input type="date" value={f.due} onChange={(x) => setF({ ...f, due: x.target.value })} /></Field>
      <div className="sm:col-span-2 lg:col-span-3"><Field label="Details"><Input value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} /></Field></div>
      <Field label="Stage"><StageSelect stages={stages} value={f.stageId} onChange={(v) => setF({ ...f, stageId: v })} /></Field>
      <div className="flex gap-2">
        <Button type="submit">Save</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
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

function StageSelect({ stages, value, onChange, id }: { stages: StageOpt[]; value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <Select id={id} aria-label={id ? undefined : "Stage"} value={value} onChange={(e) => onChange(e.target.value)}>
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

function ScheduleForm({ stages, initial, onSubmit, onCancel }: {
  stages: StageOpt[];
  initial?: ScheduleItem;
  onSubmit: (i: { title: string; kind: ScheduleKind; startAt: string; endAt: string; stageId?: string | null; artist?: string }) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const empty = { title: "", kind: "PERFORMANCE" as ScheduleKind, startAt: "", endAt: "", stageId: "", artist: "" };
  const [f, setF] = useState(
    initial
      ? {
          title: initial.title,
          kind: initial.kind,
          startAt: isoToLocalInput(initial.startAt),
          endAt: isoToLocalInput(initial.endAt),
          stageId: initial.stageId ?? "",
          artist: initial.artist ?? "",
        }
      : empty,
  );
  const [error, setError] = useState<string>();
  return (
    <form
      className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(undefined);
        if (!f.title || !f.startAt || !f.endAt) return setError("Give it a name, a start and an end.");
        if (new Date(f.endAt) <= new Date(f.startAt)) return setError("It must end after it starts.");
        const ok = await onSubmit({
          title: f.title, kind: f.kind, startAt: localInputToIso(f.startAt), endAt: localInputToIso(f.endAt),
          stageId: f.stageId || (initial ? null : undefined), artist: f.artist || undefined,
        });
        if (ok && !initial) setF(empty);
      }}
      aria-label={initial ? `Edit ${initial.title}` : "Add to the run of show"}
    >
      {error && <div className="sm:col-span-3 lg:col-span-6"><ErrorNote error={error} /></div>}
      <Field label="What"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Kind">
        <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ScheduleKind })}>
          {KINDS.map((k) => <option key={k} value={k}>{humanize(k)}</option>)}
        </Select>
      </Field>
      <Field label="From"><Input type="datetime-local" value={f.startAt} onChange={(e) => setF({ ...f, startAt: e.target.value })} /></Field>
      <Field label="To"><Input type="datetime-local" value={f.endAt} onChange={(e) => setF({ ...f, endAt: e.target.value })} /></Field>
      <Field label="Stage"><StageSelect stages={stages} value={f.stageId} onChange={(v) => setF({ ...f, stageId: v })} /></Field>
      <div className="flex items-end gap-2">
        <Button type="submit" variant="outline">{initial ? "Save" : "Add to schedule"}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
