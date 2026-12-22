"use client";

import { entriesToCsv, type EntryKind, type FinanceEntry } from "@livepro/core";
import { Button } from "@repo/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader, Select } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { categoryLabel, EntryForm, useFinance } from "@/modules/finance/shared";

export default function LedgerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Ledger />
    </Suspense>
  );
}

function Ledger() {
  const ws = useWorkspace();
  const api = useApi();
  const f = useFinance();
  const money = useMoney();
  const params = useSearchParams();
  const { query } = useSearch();
  const [kind, setKind] = useState<EntryKind | "">("");
  const [eventId, setEventId] = useState(params.get("eventId") ?? "");
  const [unpaid, setUnpaid] = useState(params.get("unpaid") === "1");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string>();
  const filter = useMemo(() => ({ kind: kind || undefined, eventId: eventId || undefined, unpaid }), [kind, eventId, unpaid]);
  const entries = useAsync(() => f.entries(filter), [f, filter]);
  const events = useAsync(() => api.events.list(ws.id), [api, ws.id]);

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await entries.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  const q = query.trim().toLowerCase();
  const rows = (entries.data ?? []).filter(
    (e) => !q || [e.description, e.counterparty, e.event?.name].some((v) => v?.toLowerCase().includes(q)),
  );
  const net = rows.reduce((s, e) => s + (e.kind === "INCOME" ? e.amountMinor : -e.amountMinor), 0);

  return (
    <>
      <PageHeader
        title="Ledger"
        subtitle="Every cost and every payment in. Mark things paid as the money moves."
        actions={
          <>
            <Button
              variant="outline"
              disabled={rows.length === 0}
              onClick={() => downloadCsv(entriesToCsv(rows, ws.currency), `${ws.name} ledger ${new Date().toISOString().slice(0, 10)}.csv`)}
            >
              Export CSV
            </Button>
            {!adding && <Button onClick={() => setAdding(true)}>Add entry</Button>}
          </>
        }
      />
      <ErrorNote error={error} />
      {adding && events.data && (
        <EntryForm
          events={events.data}
          onCancel={() => setAdding(false)}
          onSave={(v) => act(() => f.createEntry(v))}
        />
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select aria-label="Show" className="w-48" value={kind} onChange={(e) => setKind(e.target.value as EntryKind | "")}>
          <option value="">Costs and income</option>
          <option value="EXPENSE">Costs</option>
          <option value="INCOME">Income</option>
        </Select>
        <Select aria-label="Event" className="w-56" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">All events</option>
          {(events.data ?? []).map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} />
          Not yet paid
        </label>
        {rows.length > 0 && <span className="ml-auto text-sm opacity-70">Net of what&apos;s shown: <span className="font-medium tabular-nums">{money(net)}</span></span>}
      </div>
      {entries.error ? (
        <ErrorNote error={entries.error} />
      ) : !entries.data ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>{q || kind || eventId || unpaid ? "Nothing matches." : "No entries yet."}</Empty>
      ) : (
        <div className="relative overflow-x-auto rounded-md border border-[var(--lp-border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--lp-nav-hover)]">
              <tr>
                <th className="p-2">Date</th>
                <th className="p-2">Description</th>
                <th className="p-2">Event</th>
                <th className="p-2">Category</th>
                <th className="p-2 text-right">Amount</th>
                <th className="p-2">Paid</th>
                <th className="p-2"><span className="sr-only">Delete</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <Row
                  key={e.id}
                  entry={e}
                  money={money}
                  talentHref={`/w/${ws.id}/talent`}
                  financeHref={`/w/${ws.id}/finance/events/`}
                  onPaid={(paid) => act(() => f.updateEntry(e.id, { paid }))}
                  onDelete={() => window.confirm(`Delete "${e.description}"?`) && act(() => f.deleteEntry(e.id))}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Row({
  entry: e,
  money,
  talentHref,
  financeHref,
  onPaid,
  onDelete,
}: {
  entry: FinanceEntry;
  money: (m: number) => string;
  talentHref: string;
  financeHref: string;
  onPaid: (paid: boolean) => void;
  onDelete: () => void;
}) {
  const income = e.kind === "INCOME";
  return (
    <tr className="border-t border-[var(--lp-border)]">
      <td className="whitespace-nowrap p-2">{fmtDate(e.date)}</td>
      <td className="p-2">
        <div className="font-medium">{e.description}</div>
        <div className="text-xs opacity-60">
          {e.counterparty}
          {e.bookingId && (
            <>
              {e.counterparty && " · "}
              <Link className="underline" href={talentHref}>Artist fee from Talent</Link>
            </>
          )}
        </div>
      </td>
      <td className="p-2">{e.event ? <Link className="hover:underline" href={financeHref + e.event.id}>{e.event.name}</Link> : "–"}</td>
      <td className="p-2">{categoryLabel(e.category)}</td>
      <td className="whitespace-nowrap p-2 text-right font-medium tabular-nums">
        {income ? "+" : "−"}
        {money(e.amountMinor)}
      </td>
      <td className="whitespace-nowrap p-2">
        <Button
          className="h-8 px-3"
          variant={e.paid ? "ghost" : "outline"}
          aria-pressed={e.paid}
          aria-label={`${e.description}: ${e.paid ? (income ? "received" : "paid") : "not yet " + (income ? "received" : "paid")}`}
          onClick={() => onPaid(!e.paid)}
        >
          {e.paid ? `✓ ${income ? "Received" : "Paid"}` : income ? "Mark received" : "Mark paid"}
        </Button>
      </td>
      <td className="p-2 text-right">
        {!e.bookingId && (
          <button className="text-xs text-red-600 hover:underline" onClick={onDelete} aria-label={`Delete ${e.description}`}>
            Delete
          </button>
        )}
      </td>
    </tr>
  );
}

/** Saves text as a file; the BOM makes Excel read it as UTF-8. */
function downloadCsv(csv: string, filename: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
