"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorNote, Loading, PageHeader } from "@/components/page";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { Timeline } from "@/modules/production/timeline";
import { useApi } from "@/lib/api";
import { fmtRange } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

export default function GanttPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const ws = useWorkspace();
  const api = useApi();
  const canEdit = useCan("MANAGER");
  const ev = useAsync(() => api.events.get(eventId), [api, eventId]);

  if (ev.error) return <ErrorNote error={ev.error} />;
  if (!ev.data) return <Loading />;

  return (
    <>
      <Link href={`/w/${ws.id}/production/events/${eventId}`} className="text-sm opacity-70 hover:underline">← {ev.data.name}</Link>
      <PageHeader
        title="Timeline"
        subtitle={`${fmtRange(ev.data.startAt, ev.data.endAt)}${canEdit ? " · Drag to move, drag the edges to resize." : ""}`}
      />
      <Timeline
        event={ev.data}
        editable={canEdit}
        onChange={(id, startAt, endAt) => api.schedule.update(eventId, id, { startAt, endAt })}
      />
    </>
  );
}
