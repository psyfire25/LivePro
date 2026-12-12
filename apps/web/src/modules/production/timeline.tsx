"use client";

import type { EventDetail, ScheduleItem } from "@livepro/core";
import { useMemo, useRef, useState } from "react";
import { ErrorNote } from "@/components/page";
import { fmtDateTime, fmtTime, humanize } from "@/lib/format";

const HOUR = 3_600_000;
const SNAP = 5 * 60_000;

type Drag = { id: string; mode: "move" | "start" | "end"; x: number; start: number; end: number };

/** Stage-by-stage timeline of an event's schedule; items can be dragged when editable. */
export function Timeline({
  event,
  editable,
  onChange,
}: {
  event: EventDetail;
  editable: boolean;
  onChange: (id: string, startAt: string, endAt: string) => Promise<unknown>;
}) {
  const [items, setItems] = useState<ScheduleItem[]>(event.scheduleItems);
  const [selected, setSelected] = useState<ScheduleItem | null>(null);
  const [error, setError] = useState<string>();
  const drag = useRef<Drag | null>(null);
  const surface = useRef<HTMLDivElement>(null);

  const range = useMemo(() => {
    const start = new Date(event.startAt).getTime();
    const end = Math.max(new Date(event.endAt).getTime(), start + HOUR);
    const ticks: number[] = [];
    const first = new Date(start);
    first.setMinutes(0, 0, 0);
    for (let t = first.getTime() + HOUR; t < end; t += HOUR) ticks.push(t);
    return { start, end, total: end - start, ticks };
  }, [event.startAt, event.endAt]);

  const lanes = useMemo(() => {
    const ids = new Set(event.stages.map((s) => s.id));
    const out = event.stages.map((s) => ({ key: s.id, label: s.name, items: items.filter((i) => i.stageId === s.id) }));
    const general = items.filter((i) => !i.stageId || !ids.has(i.stageId));
    if (general.length || out.length === 0) out.push({ key: "general", label: "General", items: general });
    return out;
  }, [event.stages, items]);

  const pct = (t: number) => ((t - range.start) / range.total) * 100;

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !surface.current) return;
    const delta = Math.round((((e.clientX - d.x) / surface.current.clientWidth) * range.total) / SNAP) * SNAP;
    let start = d.mode === "end" ? d.start : d.start + delta;
    let end = d.mode === "start" ? d.end : d.end + delta;
    if (end - start < SNAP) {
      if (d.mode === "start") start = end - SNAP;
      else end = start + SNAP;
    }
    setItems((cur) => cur.map((i) => (i.id === d.id ? { ...i, startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString() } : i)));
  }

  async function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const item = items.find((i) => i.id === d.id);
    if (!item || (new Date(item.startAt).getTime() === d.start && new Date(item.endAt).getTime() === d.end)) return;
    try {
      setError(undefined);
      await onChange(item.id, item.startAt, item.endAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the change.");
      setItems((cur) => cur.map((i) => (i.id === d.id ? { ...i, startAt: new Date(d.start).toISOString(), endAt: new Date(d.end).toISOString() } : i)));
    }
  }

  return (
    <div onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <ErrorNote error={error} />
      <div className="lp-card overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-[10rem_1fr] text-xs opacity-60">
            <div className="py-1">Stage</div>
            <div ref={surface} className="relative h-5">
              {range.ticks.map((t) => (
                <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pct(t)}%` }}>{fmtTime(new Date(t).toISOString())}</span>
              ))}
            </div>
          </div>
          {lanes.map((lane) => (
            <div key={lane.key} className="grid grid-cols-[10rem_1fr] border-t border-[var(--lp-border)]">
              <div className="truncate py-3 pr-2 text-sm font-medium">{lane.label}</div>
              <div className="relative h-11">
                {range.ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 border-l border-[var(--lp-border)]" style={{ left: `${pct(t)}%` }} />
                ))}
                {lane.items.map((it) => {
                  const s = new Date(it.startAt).getTime();
                  const e = new Date(it.endAt).getTime();
                  const left = Math.max(0, pct(s));
                  const width = Math.max(0.5, Math.min(100, pct(e)) - left);
                  const start = (mode: Drag["mode"]) => (ev: React.PointerEvent) => {
                    if (!editable || ev.button !== 0) return;
                    ev.stopPropagation();
                    drag.current = { id: it.id, mode, x: ev.clientX, start: s, end: e };
                  };
                  return (
                    <div
                      key={it.id}
                      role="button"
                      tabIndex={0}
                      title={`${it.title} (${fmtTime(it.startAt)}–${fmtTime(it.endAt)})`}
                      onPointerDown={start("move")}
                      onDoubleClick={() => setSelected(it)}
                      onKeyDown={(k) => k.key === "Enter" && setSelected(it)}
                      className={`group absolute top-2 h-7 touch-none select-none overflow-hidden rounded-md bg-blue-600/85 px-2 text-xs leading-7 text-white whitespace-nowrap text-ellipsis hover:bg-blue-600 ${editable ? "cursor-grab active:cursor-grabbing" : ""}`}
                      style={{ left: `${left}%`, width: `${width}%` }}
                    >
                      {it.title}
                      {editable && (
                        <>
                          <span onPointerDown={start("start")} className="absolute inset-y-0 left-0 w-2 cursor-ew-resize group-hover:bg-white/25" />
                          <span onPointerDown={start("end")} className="absolute inset-y-0 right-0 w-2 cursor-ew-resize group-hover:bg-white/25" />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
      {items.length === 0 && <p className="mt-3 text-sm opacity-60">Add items to the run of show to see them here.</p>}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setSelected(null)}>
          <div className="lp-card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold">{selected.title}</h2>
              <button className="text-sm opacity-70 hover:underline" onClick={() => setSelected(null)}>Close</button>
            </div>
            <dl className="mt-3 grid grid-cols-[6rem_1fr] gap-y-1 text-sm">
              <dt className="opacity-60">Kind</dt><dd>{humanize(selected.kind)}</dd>
              <dt className="opacity-60">From</dt><dd>{fmtDateTime(selected.startAt)}</dd>
              <dt className="opacity-60">To</dt><dd>{fmtDateTime(selected.endAt)}</dd>
              {selected.artist && (<><dt className="opacity-60">Artist</dt><dd>{selected.artist}</dd></>)}
              {selected.notes && (<><dt className="opacity-60">Notes</dt><dd>{selected.notes}</dd></>)}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
