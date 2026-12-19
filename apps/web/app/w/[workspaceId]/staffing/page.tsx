"use client";

import type { Event, RosterEntry, Shift, StaffingRequestStatus } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useState } from "react";
import { Empty, ErrorNote, Field, Loading, PageHeader, Section, Select } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtDateTime, fmtTime, isoToLocalInput, localInputToIso } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

export default function StaffingPage() {
  const ws = useWorkspace();
  const api = useApi();
  const isLead = useCan("LEAD");
  const isManager = useCan("MANAGER");
  const { query } = useSearch();
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState<string>();

  const data = useAsync(async () => {
    const [roster, shifts, requests, events] = await Promise.all([
      api.staffing.roster(ws.id),
      api.staffing.shifts(),
      api.staffing.requests(),
      ws.modules.includes("PRODUCTION") ? api.events.list(ws.id) : Promise.resolve([] as Event[]),
    ]);
    // Shifts and requests come back for all of the user's workspaces; keep this one's.
    const inWs = (e?: Event | null) => !e || e.workspaceId === ws.id;
    return { roster, shifts: shifts.filter((s) => inWs(s.event)), requests: requests.filter((r) => inWs(r.event)), events };
  }, [api, ws.id]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await data.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (data.error) return <ErrorNote error={data.error} />;
  if (!data.data) return <Loading />;
  const { roster, shifts, requests, events } = data.data;
  const q = query.trim().toLowerCase();
  const people = roster.filter((p) => !q || `${p.name ?? ""} ${p.email}`.toLowerCase().includes(q));
  const upcoming = shifts.filter((s) => new Date(s.endAt).getTime() >= Date.now());
  // Forms offer events that haven't finished, soonest first.
  const openEvents = events.filter((e) => new Date(e.endAt).getTime() >= Date.now());

  return (
    <>
      <PageHeader title="Staffing" subtitle="Your crew, their shifts and what each event still needs." />
      <ErrorNote error={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={`Roster (${roster.length})`}>
          {people.length === 0 ? <Empty>No one matches.</Empty> : (
            <ul className="divide-y divide-[var(--lp-border)]">
              {people.map((p) => (
                <li key={p.id} className="flex justify-between py-2 text-sm">
                  <span>
                    <span className="font-medium">{p.name ?? p.email}</span>
                    {p.name && !isPlaceholderEmail(p.email) && <span className="ml-2 text-xs opacity-60">{p.email}</span>}
                  </span>
                  <span className="text-xs opacity-60">{p.shifts.length} shift{p.shifts.length === 1 ? "" : "s"}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Staffing requests">
          {isLead && openEvents.length > 0 && <RequestForm events={openEvents} onSubmit={(i) => act(() => api.staffing.createRequest(i))} />}
          {requests.length === 0 ? <Empty>No open requests.</Empty> : (
            <ul className="divide-y divide-[var(--lp-border)]">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>{r.quantity} × {r.role}{r.event ? ` · ${r.event.name}` : ""}</span>
                  <span className="flex items-center gap-2">
                    <RequestStatus status={r.status} />
                    {isManager && r.status === "PENDING" && (
                      <>
                        <Button className="h-8 px-3" variant="outline" onClick={() => act(() => api.staffing.setRequestStatus(r.id, "APPROVED"))}>Approve</Button>
                        <Button className="h-8 px-3" variant="ghost" onClick={() => act(() => api.staffing.setRequestStatus(r.id, "REJECTED"))}>Decline</Button>
                      </>
                    )}
                    {isLead && (
                      <button
                        className="text-xs text-red-600 hover:underline"
                        aria-label={`Withdraw request for ${r.role}`}
                        onClick={() => window.confirm(`Withdraw the request for ${r.quantity} × ${r.role}?`) && act(() => api.staffing.deleteRequest(r.id))}
                      >
                        Withdraw
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="Upcoming shifts">
        {isManager && openEvents.length > 0 && <ShiftForm roster={roster} events={openEvents} onSubmit={(i) => act(() => api.staffing.createShift(i))} />}
        {upcoming.length === 0 ? <Empty>No upcoming shifts.</Empty> : (
          <table className="w-full text-left text-sm">
            <thead><tr className="opacity-60"><th className="py-1">When</th><th>Who</th><th>Role</th><th>Event</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {upcoming.map((s) =>
                editing === s.id ? (
                  <tr key={s.id} className="border-t border-[var(--lp-border)]">
                    <td colSpan={5} className="py-2">
                      <ShiftEditor
                        shift={s}
                        onCancel={() => setEditing(undefined)}
                        onSave={async (v) => {
                          if (await act(() => api.staffing.updateShift(s.id, v))) setEditing(undefined);
                        }}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={s.id} className="border-t border-[var(--lp-border)]">
                    <td className="py-2">{fmtDateTime(s.startAt)}–{fmtTime(s.endAt)}</td>
                    <td>{s.user?.name ?? s.user?.email ?? "–"}</td>
                    <td>
                      {s.role}
                      {s.notes && <div className="text-xs opacity-60">{s.notes}</div>}
                    </td>
                    <td>{s.event?.name ?? "–"}</td>
                    <td className="text-right">
                      {isManager && s.event && (
                        <span className="flex justify-end gap-3 text-xs">
                          <button className="opacity-70 hover:underline hover:opacity-100" aria-label={`Edit ${s.role} shift`} onClick={() => setEditing(s.id)}>Edit</button>
                          <button
                            className="text-red-600 hover:underline"
                            aria-label={`Delete ${s.role} shift`}
                            onClick={() => window.confirm(`Delete this ${s.role} shift?`) && act(() => api.staffing.deleteShift(s.id))}
                          >
                            Delete
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}

/** The API stores user@users.invalid when it couldn't read someone's email from Clerk. */
const isPlaceholderEmail = (email: string) => email.endsWith("@users.invalid");

const STATUS_STYLE: Record<StaffingRequestStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  APPROVED: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  REJECTED: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
};
const STATUS_LABEL: Record<StaffingRequestStatus, string> = { PENDING: "Waiting", APPROVED: "Approved", REJECTED: "Declined" };

function RequestStatus({ status }: { status: StaffingRequestStatus }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}>{STATUS_LABEL[status] ?? status}</span>;
}

function RequestForm({ events, onSubmit }: { events: Event[]; onSubmit: (i: { eventId: string; role: string; quantity: number }) => Promise<boolean> }) {
  const [f, setF] = useState({ eventId: events[0]?.id ?? "", role: "", quantity: "1" });
  return (
    <form
      className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_5rem_auto]"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!f.role.trim() || !f.eventId) return;
        if (await onSubmit({ eventId: f.eventId, role: f.role.trim(), quantity: Math.max(1, Number(f.quantity) || 1) })) setF({ ...f, role: "", quantity: "1" });
      }}
    >
      <Select aria-label="Event" value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}>
        {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
      </Select>
      <Input aria-label="Role" placeholder="Role, e.g. Rigger" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
      <Input aria-label="How many" type="number" min={1} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
      <Button type="submit" variant="outline">Request</Button>
    </form>
  );
}

function ShiftForm({ roster, events, onSubmit }: {
  roster: RosterEntry[];
  events: Event[];
  onSubmit: (i: { userId: string; eventId?: string; role: string; startAt: string; endAt: string }) => Promise<boolean>;
}) {
  const empty = { userId: roster[0]?.id ?? "", eventId: events[0]?.id ?? "", role: "", startAt: "", endAt: "" };
  const [f, setF] = useState(empty);
  return (
    <form
      className="mb-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!f.userId || !f.eventId || !f.role.trim() || !f.startAt || !f.endAt) return;
        const ok = await onSubmit({
          userId: f.userId, eventId: f.eventId, role: f.role.trim(),
          startAt: localInputToIso(f.startAt), endAt: localInputToIso(f.endAt),
        });
        if (ok) setF(empty);
      }}
    >
      <Field label="Who">
        <Select value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}>
          {roster.map((p) => <option key={p.id} value={p.id}>{p.name ?? p.email}</option>)}
        </Select>
      </Field>
      <Field label="Event">
        <Select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value })}>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </Select>
      </Field>
      <Field label="Role"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
      <Field label="From"><Input type="datetime-local" value={f.startAt} onChange={(e) => setF({ ...f, startAt: e.target.value })} /></Field>
      <Field label="To"><Input type="datetime-local" value={f.endAt} onChange={(e) => setF({ ...f, endAt: e.target.value })} /></Field>
      <div className="flex items-end"><Button type="submit" variant="outline">Add shift</Button></div>
    </form>
  );
}

function ShiftEditor({ shift, onSave, onCancel }: {
  shift: Shift;
  onSave: (v: { startAt: string; endAt: string; role: string; notes: string | null }) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    role: shift.role,
    startAt: isoToLocalInput(shift.startAt),
    endAt: isoToLocalInput(shift.endAt),
    notes: shift.notes ?? "",
  });
  const [error, setError] = useState<string>();
  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      aria-label={`Edit ${shift.role} shift`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.role.trim()) return setError("Give the shift a role.");
        if (new Date(f.endAt) <= new Date(f.startAt)) return setError("The shift must end after it starts.");
        onSave({ role: f.role.trim(), startAt: localInputToIso(f.startAt), endAt: localInputToIso(f.endAt), notes: f.notes.trim() || null });
      }}
    >
      {error && <div className="sm:col-span-2 lg:col-span-5"><ErrorNote error={error} /></div>}
      <Field label="Role"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} autoFocus /></Field>
      <Field label="From"><Input type="datetime-local" value={f.startAt} onChange={(e) => setF({ ...f, startAt: e.target.value })} /></Field>
      <Field label="To"><Input type="datetime-local" value={f.endAt} onChange={(e) => setF({ ...f, endAt: e.target.value })} /></Field>
      <Field label="Notes"><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      <div className="flex items-end gap-2">
        <Button type="submit">Save</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
