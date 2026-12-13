"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Button } from "@repo/ui";
import { Empty, ErrorNote, Loading, PageHeader } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { EventForm } from "@/modules/production/event-form";
import { useApi } from "@/lib/api";
import { fmtDateTime, humanize } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

export default function ProductionPage() {
  const ws = useWorkspace();
  const api = useApi();
  const canCreate = useCan("MANAGER");
  const { query } = useSearch();
  const [creating, setCreating] = useState(false);
  const events = useAsync(() => api.events.list(ws.id), [api, ws.id]);

  const q = query.trim().toLowerCase();
  const matches = (events.data ?? []).filter(
    (e) => !q || e.name.toLowerCase().includes(q) || (e.location ?? "").toLowerCase().includes(q),
  );
  // Upcoming soonest first, then past events, most recent first.
  const now = Date.now();
  const upcoming = matches.filter((e) => new Date(e.endAt).getTime() >= now);
  const past = matches.filter((e) => new Date(e.endAt).getTime() < now).reverse();
  const rows = [...upcoming, ...past];

  return (
    <>
      <PageHeader
        title="Production"
        subtitle="Events, stages, run of show and tasks."
        actions={canCreate && !creating && <Button onClick={() => setCreating(true)}>New event</Button>}
      />

      {creating && (
        <EventForm
          workspaceId={ws.id}
          onCancel={() => setCreating(false)}
          onCreated={async () => {
            setCreating(false);
            await events.reload();
          }}
        />
      )}

      <ErrorNote error={events.error} />
      {events.loading && !events.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{q ? "No events match your search." : canCreate ? "No events yet. Create your first one." : "No events yet."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[var(--lp-border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--lp-nav-hover)]">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Type</th>
                <th className="p-2">Starts</th>
                <th className="p-2">Ends</th>
                <th className="p-2">Location</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <Fragment key={e.id}>
                  {i === upcoming.length && (
                    <tr className="border-t border-[var(--lp-border)]">
                      <th colSpan={5} className="p-2 text-xs font-semibold uppercase tracking-wide opacity-60">Past events</th>
                    </tr>
                  )}
                  <tr className={`border-t border-[var(--lp-border)] ${i >= upcoming.length ? "opacity-70" : ""}`}>
                    <td className="p-2">
                      <Link className="font-medium hover:underline" href={`/w/${ws.id}/production/events/${e.id}`}>
                        {e.name}
                      </Link>
                    </td>
                    <td className="p-2">{humanize(e.type)}</td>
                    <td className="p-2">{fmtDateTime(e.startAt)}</td>
                    <td className="p-2">{fmtDateTime(e.endAt)}</td>
                    <td className="p-2">{e.location ?? "–"}</td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
