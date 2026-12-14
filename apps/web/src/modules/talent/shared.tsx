"use client";

import type { ArtistInput, Booking, BookingInput, BookingStatus, ContractStatus, Event } from "@livepro/core";
import { parseMoney } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useMemo, useState } from "react";
import { ErrorNote, Field, Select } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { isoToLocalInput, localInputToIso } from "@/lib/format";
import { moneyInput } from "@/lib/money";
import { useAsync } from "@/lib/use-async";

export function useTalent() {
  const api = useApi();
  const ws = useWorkspace();
  return useMemo(() => api.talent(ws.id), [api, ws.id]);
}

const STATUS_STYLE: Record<BookingStatus, string> = {
  ENQUIRY: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  OFFERED: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  CONFIRMED: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  CANCELLED: "bg-red-100 text-red-900 line-through dark:bg-red-950 dark:text-red-200",
};
export const STATUS_LABEL: Record<BookingStatus, string> = {
  ENQUIRY: "Enquiry",
  OFFERED: "Offered",
  CONFIRMED: "Confirmed",
  CANCELLED: "Cancelled",
};
export const NEXT_ACTION: Partial<Record<BookingStatus, string>> = { ENQUIRY: "Mark offered", OFFERED: "Confirm" };
export const CONTRACT_LABEL: Record<ContractStatus, string> = { NONE: "No contract", SENT: "Contract sent", SIGNED: "Signed" };

export function BookingBadge({ status }: { status: BookingStatus }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

type BookingFormValue = BookingInput;

/**
 * Create or edit a booking. When editing, the artist and event are fixed.
 * `artists` supplies names and usual fees for a new booking.
 */
export function BookingForm({
  events,
  artists,
  initial,
  fixedArtistId,
  onSave,
  onCancel,
}: {
  events: Event[];
  artists: { id: string; name: string; defaultFeeMinor: number | null }[];
  initial?: Booking;
  fixedArtistId?: string;
  onSave: (v: BookingFormValue) => Promise<boolean>;
  onCancel: () => void;
}) {
  const api = useApi();
  const firstArtist = fixedArtistId ?? artists[0]?.id ?? "";
  const [f, setF] = useState({
    artistId: initial?.artistId ?? firstArtist,
    eventId: initial?.eventId ?? events[0]?.id ?? "",
    stageId: initial?.stageId ?? "",
    status: initial?.status ?? ("ENQUIRY" as BookingStatus),
    setStart: initial?.setStart ? isoToLocalInput(initial.setStart) : "",
    setEnd: initial?.setEnd ? isoToLocalInput(initial.setEnd) : "",
    fee: moneyInput(initial ? initial.feeMinor : artists.find((a) => a.id === firstArtist)?.defaultFeeMinor),
    contract: initial?.contract ?? ("NONE" as ContractStatus),
    notes: initial?.notes ?? "",
  });
  const [error, setError] = useState<string>();
  const stages = useAsync(() => (f.eventId ? api.stages.list(f.eventId) : Promise.resolve([])), [api, f.eventId]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const editing = !!initial;

  return (
    <form
      className="lp-card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      aria-label={editing ? `Edit booking for ${initial.artist.name}` : "New booking"}
      onSubmit={async (e) => {
        e.preventDefault();
        setError(undefined);
        if (!f.artistId) return setError("Choose an artist.");
        if (!f.eventId) return setError("Choose an event.");
        if (!!f.setStart !== !!f.setEnd) return setError("Give both set times, or neither.");
        const fee = f.fee.trim() ? parseMoney(f.fee) : 0;
        if (fee === null) return setError("Fee should look like 1200 or 1,200.00.");
        await onSave({
          artistId: f.artistId,
          eventId: f.eventId,
          stageId: f.stageId || null,
          status: f.status,
          setStart: f.setStart ? localInputToIso(f.setStart) : null,
          setEnd: f.setEnd ? localInputToIso(f.setEnd) : null,
          feeMinor: fee,
          contract: f.contract,
          notes: f.notes.trim() || null,
        });
      }}
    >
      <div className="sm:col-span-2 lg:col-span-4"><ErrorNote error={error} /></div>
      {!editing && !fixedArtistId && (
        <Field label="Artist">
          <Select
            value={f.artistId}
            onChange={(e) => {
              const a = artists.find((x) => x.id === e.target.value);
              setF({ ...f, artistId: e.target.value, fee: moneyInput(a?.defaultFeeMinor) });
            }}
          >
            {artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
      )}
      {!editing && (
        <Field label="Event">
          <Select value={f.eventId} onChange={(e) => setF({ ...f, eventId: e.target.value, stageId: "" })}>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Stage">
        <Select value={f.stageId} onChange={set("stageId")}>
          <option value="">No stage</option>
          {(stages.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <Field label="Status">
        <Select value={f.status} onChange={set("status")}>
          {(Object.keys(STATUS_LABEL) as BookingStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </Select>
      </Field>
      <Field label="Set starts"><Input type="datetime-local" value={f.setStart} onChange={set("setStart")} /></Field>
      <Field label="Set ends"><Input type="datetime-local" value={f.setEnd} onChange={set("setEnd")} /></Field>
      <Field label="Fee"><Input inputMode="decimal" value={f.fee} onChange={set("fee")} placeholder="0" /></Field>
      <Field label="Contract">
        <Select value={f.contract} onChange={set("contract")}>
          {(Object.keys(CONTRACT_LABEL) as ContractStatus[]).map((c) => <option key={c} value={c}>{CONTRACT_LABEL[c]}</option>)}
        </Select>
      </Field>
      <div className="sm:col-span-2 lg:col-span-3">
        <Field label="Notes"><Input value={f.notes} onChange={set("notes")} placeholder="Travel, guest list, anything to remember" /></Field>
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit">{editing ? "Save" : "Add booking"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
      <p className="text-xs opacity-60 sm:col-span-2 lg:col-span-4">
        Once confirmed, the set goes on the event&apos;s run of show and the fee goes to Finance as a cost to pay.
      </p>
    </form>
  );
}

export function ArtistForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<ArtistInput>;
  onSave: (v: ArtistInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    genre: initial?.genre ?? "",
    agent: initial?.agent ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    homeCity: initial?.homeCity ?? "",
    fee: moneyInput(initial?.defaultFeeMinor),
    techRider: initial?.techRider ?? "",
    hospitalityRider: initial?.hospitalityRider ?? "",
    notes: initial?.notes ?? "",
  });
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const text = (v: string) => v.trim() || null;
  const area = "min-h-20 w-full rounded-md border border-[var(--lp-border)] bg-[var(--lp-card-bg)] px-3 py-2 text-sm";
  return (
    <form
      className="lp-card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      aria-label={initial?.name ? `Edit ${initial.name}` : "New artist"}
      onSubmit={async (e) => {
        e.preventDefault();
        setError(undefined);
        if (!f.name.trim()) return setError("Give the artist a name.");
        const fee = f.fee.trim() ? parseMoney(f.fee) : null;
        if (f.fee.trim() && fee === null) return setError("Usual fee should look like 1200 or 1,200.00.");
        await onSave({
          name: f.name.trim(),
          genre: text(f.genre),
          agent: text(f.agent),
          email: text(f.email),
          phone: text(f.phone),
          homeCity: text(f.homeCity),
          defaultFeeMinor: fee,
          techRider: text(f.techRider),
          hospitalityRider: text(f.hospitalityRider),
          notes: text(f.notes),
        });
      }}
    >
      <div className="sm:col-span-2 lg:col-span-3"><ErrorNote error={error} /></div>
      <Field label="Name"><Input value={f.name} onChange={set("name")} autoFocus /></Field>
      <Field label="Genre"><Input value={f.genre} onChange={set("genre")} /></Field>
      <Field label="Agent or management"><Input value={f.agent} onChange={set("agent")} /></Field>
      <Field label="Email"><Input type="email" value={f.email} onChange={set("email")} /></Field>
      <Field label="Phone"><Input type="tel" value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Based in"><Input value={f.homeCity} onChange={set("homeCity")} /></Field>
      <Field label="Usual fee"><Input inputMode="decimal" value={f.fee} onChange={set("fee")} /></Field>
      <div className="sm:col-span-2 lg:col-span-3 grid gap-3 lg:grid-cols-3">
        <Field label="Technical rider"><textarea className={area} value={f.techRider} onChange={set("techRider")} placeholder="Decks, mixer, monitors…" /></Field>
        <Field label="Hospitality rider"><textarea className={area} value={f.hospitalityRider} onChange={set("hospitalityRider")} placeholder="Drinks, food, guest list…" /></Field>
        <Field label="Notes"><textarea className={area} value={f.notes} onChange={set("notes")} /></Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit">{initial?.name ? "Save" : "Add artist"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

/** "21:00–22:30", with the day when the set isn't on the event's first day. */
export function setTime(b: Pick<Booking, "setStart" | "setEnd">, fmtTime: (iso: string) => string) {
  if (!b.setStart || !b.setEnd) return "Time to be agreed";
  return `${fmtTime(b.setStart)}–${fmtTime(b.setEnd)}`;
}
