"use client";

import type { Booking, BookingStatus } from "@livepro/core";
import { nextBookingStatus } from "@livepro/core";
import { Button } from "@repo/ui";
import Link from "next/link";
import { Fragment, useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { differentDays, fmtDate, fmtDay, fmtTime } from "@/lib/format";
import { useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { ContractFiles } from "@/modules/talent/contract-files";
import { BookingBadge, BookingForm, CONTRACT_LABEL, NEXT_ACTION, setTime, useTalent } from "@/modules/talent/shared";

export default function LineupPage() {
  const ws = useWorkspace();
  const api = useApi();
  const t = useTalent();
  const money = useMoney();
  const isManager = useCan("MANAGER");
  const { query } = useSearch();
  const [showPast, setShowPast] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [filesFor, setFilesFor] = useState<string>();
  const [error, setError] = useState<string>();

  const bookings = useAsync(() => t.bookings(), [t]);
  const events = useAsync(() => api.events.list(ws.id), [api, ws.id]);
  const artists = useAsync(() => (isManager ? t.artists() : Promise.resolve([])), [t, isManager]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await bookings.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (bookings.error) return <ErrorNote error={bookings.error} />;
  if (!bookings.data || !events.data) return <Loading />;

  const now = Date.now();
  const openEvents = events.data.filter((e) => new Date(e.endAt).getTime() > now);
  const q = query.trim().toLowerCase();
  const rows = bookings.data.filter(
    (b) =>
      (showPast || new Date(b.event.endAt).getTime() > now) &&
      (!q || b.artist.name.toLowerCase().includes(q) || b.event.name.toLowerCase().includes(q)),
  );
  const groups = groupByEvent(rows);
  const hasProduction = ws.modules.includes("PRODUCTION");

  return (
    <>
      <PageHeader
        title="Line-up"
        subtitle="Who's playing where, and how far along each booking is."
        actions={
          isManager && !adding && (
            <Button onClick={() => setAdding(true)} disabled={!artists.data?.length || !openEvents.length}>
              Book an artist
            </Button>
          )
        }
      />
      {isManager && artists.data?.length === 0 && (
        <p className="mb-4 text-sm opacity-70">
          Add an artist on the <Link className="underline" href={`/w/${ws.id}/talent/artists`}>Artists</Link> tab to start booking.
        </p>
      )}
      <ErrorNote error={error} />
      {adding && artists.data && (
        <BookingForm
          events={openEvents}
          artists={artists.data}
          onCancel={() => setAdding(false)}
          onSave={async (v) => {
            const ok = await act(() => t.createBooking(v));
            if (ok) setAdding(false);
            return ok;
          }}
        />
      )}
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
        Show past events
      </label>
      {groups.length === 0 ? (
        <Empty>{q ? "Nothing matches." : "No bookings yet."}</Empty>
      ) : (
        groups.map(({ event, items }) => (
          <section key={event.id} className="mb-6" aria-label={event.name}>
            <h2 className="mb-2 flex flex-wrap items-baseline gap-x-3 text-lg font-semibold">
              {hasProduction ? (
                <Link className="hover:underline" href={`/w/${ws.id}/production/events/${event.id}`}>{event.name}</Link>
              ) : (
                event.name
              )}
              <span className="text-sm font-normal opacity-60">{fmtDate(event.startAt)}</span>
            </h2>
            <div className="@container relative overflow-x-auto rounded-md border border-[var(--lp-border)]">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--lp-nav-hover)]">
                  <tr>
                    <th className="p-2">Set</th>
                    <th className="p-2">Artist</th>
                    <th className="p-2">Stage</th>
                    <th className="p-2">Status</th>
                    {isManager && <th className="p-2">Contract</th>}
                    {isManager && <th className="p-2 text-right">Fee</th>}
                    {isManager && <th className="p-2"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((b) => (
                    <Fragment key={b.id}>
                      <tr className={`border-t border-[var(--lp-border)] ${b.status === "CANCELLED" ? "opacity-60" : ""}`}>
                        <td className="whitespace-nowrap p-2 tabular-nums">
                          {b.setStart && differentDays(b.setStart, event.startAt) && <span className="mr-1 opacity-60">{fmtDay(b.setStart)}</span>}
                          {setTime(b, fmtTime)}
                        </td>
                        <td className="p-2 font-medium">
                          <Link className="hover:underline" href={`/w/${ws.id}/talent/artists/${b.artistId}`}>{b.artist.name}</Link>
                        </td>
                        <td className="p-2">{b.stage?.name ?? "–"}</td>
                        <td className="p-2"><BookingBadge status={b.status} /></td>
                        {isManager && (
                          <td className="p-2">
                            {CONTRACT_LABEL[b.contract]}
                            <button
                              className="block text-xs underline opacity-70 hover:opacity-100"
                              aria-expanded={filesFor === b.id}
                              aria-label={`Contract files for ${b.artist.name}`}
                              onClick={() => setFilesFor(filesFor === b.id ? undefined : b.id)}
                            >
                              {b.contractFiles?.length ? `${b.contractFiles.length} file${b.contractFiles.length > 1 ? "s" : ""}` : "Add file"}
                            </button>
                          </td>
                        )}
                        {isManager && (
                          <td className="p-2 text-right tabular-nums">
                            {b.feeMinor != null ? money(b.feeMinor) : "–"}
                            {b.financeEntry?.paid && <span className="ml-1 text-xs text-green-700 dark:text-green-400">paid</span>}
                          </td>
                        )}
                        {isManager && (
                          <td className="whitespace-nowrap p-2 text-right">
                            <Actions
                              booking={b}
                              onAdvance={(s) => act(() => t.updateBooking(b.id, { status: s }))}
                              onEdit={() => setEditing(editing === b.id ? undefined : b.id)}
                              onCancelBooking={() =>
                                window.confirm(`Cancel ${b.artist.name} at ${event.name}? Their set comes off the run of show.`) &&
                                act(() => t.updateBooking(b.id, { status: "CANCELLED" }))
                              }
                            />
                          </td>
                        )}
                      </tr>
                      {filesFor === b.id && (
                        <tr>
                          <td colSpan={7} className="p-2"><div className="sticky left-2 w-[calc(100cqw-1rem)]"><ContractFiles booking={b} onChange={bookings.reload} /></div></td>
                        </tr>
                      )}
                      {editing === b.id && (
                        <tr>
                          <td colSpan={7} className="p-2">
                            <div className="sticky left-2 w-[calc(100cqw-1rem)]">
                              <BookingForm
                                events={[]}
                                artists={[]}
                                initial={b}
                                onCancel={() => setEditing(undefined)}
                                onSave={async (v) => {
                                  const ok = await act(() =>
                                    t.updateBooking(b.id, {
                                      stageId: v.stageId,
                                      status: v.status,
                                      setStart: v.setStart,
                                      setEnd: v.setEnd,
                                      feeMinor: v.feeMinor,
                                      contract: v.contract,
                                      notes: v.notes,
                                    }),
                                  );
                                  if (ok) setEditing(undefined);
                                  return ok;
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
    </>
  );
}

function Actions({
  booking,
  onAdvance,
  onEdit,
  onCancelBooking,
}: {
  booking: Booking;
  onAdvance: (s: BookingStatus) => void;
  onEdit: () => void;
  onCancelBooking: () => void;
}) {
  const next = nextBookingStatus(booking.status);
  return (
    <div className="flex justify-end gap-1">
      {next && (
        <Button className="h-8 px-3" variant="outline" onClick={() => onAdvance(next)} aria-label={`${NEXT_ACTION[booking.status]}: ${booking.artist.name}`}>
          {NEXT_ACTION[booking.status]}
        </Button>
      )}
      <Button className="h-8 px-3" variant="ghost" onClick={onEdit} aria-label={`Edit ${booking.artist.name}`}>Edit</Button>
      {booking.status !== "CANCELLED" && (
        <Button className="h-8 px-3" variant="ghost" onClick={onCancelBooking} aria-label={`Cancel ${booking.artist.name}`}>
          Cancel
        </Button>
      )}
    </div>
  );
}

/** Bookings by event, events soonest first, sets in running order (untimed last). */
function groupByEvent(bookings: Booking[]) {
  const map = new Map<string, { event: Booking["event"]; items: Booking[] }>();
  for (const b of bookings) {
    const g = map.get(b.eventId) ?? { event: b.event, items: [] };
    g.items.push(b);
    map.set(b.eventId, g);
  }
  const groups = [...map.values()].sort((a, b) => a.event.startAt.localeCompare(b.event.startAt));
  for (const g of groups) {
    g.items.sort(
      (a, b) =>
        Number(a.status === "CANCELLED") - Number(b.status === "CANCELLED") ||
        (a.setStart ?? "9").localeCompare(b.setStart ?? "9"),
    );
  }
  return groups;
}
