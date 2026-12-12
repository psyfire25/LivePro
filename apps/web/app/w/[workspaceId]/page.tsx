"use client";

import { MODULES } from "@livepro/core";
import Link from "next/link";
import { Empty, ErrorNote, Loading, PageHeader, Section } from "@/components/page";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtDateTime, fmtRange, humanize } from "@/lib/format";
import { MODULE_ROUTES } from "@/lib/modules";
import { useAsync } from "@/lib/use-async";

export default function Dashboard() {
  const ws = useWorkspace();
  const api = useApi();
  const hasProduction = ws.modules.includes("PRODUCTION");
  const hasStaffing = ws.modules.includes("STAFFING");

  const events = useAsync(async () => (hasProduction ? api.events.list(ws.id) : []), [api, ws.id, hasProduction]);
  const shifts = useAsync(async () => (hasStaffing ? api.staffing.myShifts() : []), [api, hasStaffing]);

  const now = Date.now();
  const upcoming = (events.data ?? []).filter((e) => new Date(e.endAt).getTime() >= now).slice(0, 5);
  const myShifts = (shifts.data ?? [])
    .filter((s) => new Date(s.endAt).getTime() >= now && (!s.event || s.event.workspaceId === ws.id))
    .slice(0, 5);

  return (
    <>
      <PageHeader title={ws.name} subtitle={`You're a ${humanize(ws.role).toLowerCase()} here.`} />

      <div className="grid gap-6 lg:grid-cols-2">
        {hasProduction && (
          <Section title="Upcoming events" actions={<Link className="text-sm underline" href={`/w/${ws.id}/production`}>All events</Link>}>
            <ErrorNote error={events.error} />
            {events.loading ? (
              <Loading />
            ) : upcoming.length === 0 ? (
              <Empty>No upcoming events.</Empty>
            ) : (
              <ul className="divide-y divide-[var(--lp-border)]">
                {upcoming.map((e) => (
                  <li key={e.id} className="py-2">
                    <Link href={`/w/${ws.id}/production/events/${e.id}`} className="font-medium hover:underline">
                      {e.name}
                    </Link>
                    <div className="text-xs opacity-60">{fmtRange(e.startAt, e.endAt)}</div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {hasStaffing && (
          <Section title="My next shifts">
            <ErrorNote error={shifts.error} />
            {shifts.loading ? (
              <Loading />
            ) : myShifts.length === 0 ? (
              <Empty>You have no upcoming shifts.</Empty>
            ) : (
              <ul className="divide-y divide-[var(--lp-border)]">
                {myShifts.map((s) => (
                  <li key={s.id} className="py-2">
                    <div className="font-medium">{s.role}{s.event ? ` · ${s.event.name}` : ""}</div>
                    <div className="text-xs opacity-60">{fmtDateTime(s.startAt)}</div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </div>

      <Section title="Modules">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.filter((m) => ws.modules.includes(m.key) && MODULE_ROUTES[m.key]).map((m) => (
            <Link key={m.key} href={`/w/${ws.id}/${MODULE_ROUTES[m.key]!.path}`} className="rounded-md border border-[var(--lp-border)] p-4 hover:bg-[var(--lp-nav-hover)]">
              <div className="text-xl">{MODULE_ROUTES[m.key]!.icon}</div>
              <div className="mt-1 font-medium">{m.label}</div>
              <div className="text-xs opacity-60">{m.description}</div>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
