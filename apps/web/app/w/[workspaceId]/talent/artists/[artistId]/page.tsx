"use client";

import { Button } from "@repo/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader, Section } from "@/components/page";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useApi } from "@/lib/api";
import { fmtDate, fmtTime } from "@/lib/format";
import { useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { ArtistForm, BookingBadge, BookingForm, CONTRACT_LABEL, setTime, useTalent } from "@/modules/talent/shared";

export default function ArtistPage() {
  const { artistId } = useParams<{ artistId: string }>();
  const ws = useWorkspace();
  const api = useApi();
  const t = useTalent();
  const router = useRouter();
  const money = useMoney();
  const isManager = useCan("MANAGER");
  const artist = useAsync(() => t.artist(artistId), [t, artistId]);
  const events = useAsync(() => (isManager ? api.events.list(ws.id) : Promise.resolve([])), [api, ws.id, isManager]);
  const [editing, setEditing] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string>();

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await artist.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (artist.error) return <ErrorNote error={artist.error} />;
  if (!artist.data) return <Loading />;
  const a = artist.data;
  const openEvents = (events.data ?? []).filter((e) => new Date(e.endAt).getTime() > Date.now());
  const contact = [a.agent, a.email, a.phone].filter(Boolean);

  return (
    <>
      <PageHeader
        title={a.name}
        subtitle={[a.genre, a.homeCity && `based in ${a.homeCity}`].filter(Boolean).join(" · ") || undefined}
        actions={
          isManager && !editing && (
            <>
              <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
              <Button onClick={() => setBooking(true)} disabled={!openEvents.length}>Book</Button>
            </>
          )
        }
      />
      <ErrorNote error={error} />
      {editing && (
        <ArtistForm
          initial={a}
          onCancel={() => setEditing(false)}
          onSave={async (v) => {
            const ok = await act(() => t.updateArtist(a.id, v));
            if (ok) setEditing(false);
            return ok;
          }}
        />
      )}
      {booking && (
        <BookingForm
          events={openEvents}
          artists={[a]}
          fixedArtistId={a.id}
          onCancel={() => setBooking(false)}
          onSave={async (v) => {
            const ok = await act(() => t.createBooking(v));
            if (ok) setBooking(false);
            return ok;
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Contact">
          {contact.length || isManager ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="opacity-60">Agent</dt><dd>{a.agent ?? "–"}</dd>
              {isManager && <><dt className="opacity-60">Email</dt><dd>{a.email ? <a className="underline" href={`mailto:${a.email}`}>{a.email}</a> : "–"}</dd></>}
              {isManager && <><dt className="opacity-60">Phone</dt><dd>{a.phone ? <a className="underline" href={`tel:${a.phone}`}>{a.phone}</a> : "–"}</dd></>}
              {isManager && <><dt className="opacity-60">Usual fee</dt><dd>{a.defaultFeeMinor != null ? money(a.defaultFeeMinor) : "–"}</dd></>}
            </dl>
          ) : (
            <p className="text-sm opacity-60">Ask a manager for contact details.</p>
          )}
        </Section>
        <Section title="Technical rider"><Prose text={a.techRider} /></Section>
        <Section title="Hospitality rider"><Prose text={a.hospitalityRider} /></Section>
      </div>
      {a.notes && <Section title="Notes"><Prose text={a.notes} /></Section>}

      <Section title="Bookings">
        {a.bookings.length === 0 ? (
          <Empty>Not booked yet.</Empty>
        ) : (
          <ul className="divide-y divide-[var(--lp-border)]">
            {a.bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <div className="font-medium">{b.event.name}</div>
                  <div className="text-xs opacity-60">
                    {fmtDate(b.event.startAt)} · {setTime(b, fmtTime)}{b.stage ? ` · ${b.stage.name}` : ""}
                    {isManager && ` · ${CONTRACT_LABEL[b.contract]}`}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {isManager && b.feeMinor != null && <span className="tabular-nums">{money(b.feeMinor)}</span>}
                  <BookingBadge status={b.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isManager && (
        <div className="flex justify-between">
          <Link className="text-sm underline" href={`/w/${ws.id}/talent`}>Back to the line-up</Link>
          <button
            className="text-sm text-red-600 hover:underline"
            onClick={async () => {
              if (!window.confirm(`Delete ${a.name}? Their bookings and sets on the run of show go too. Fees already paid stay in Finance.`)) return;
              try {
                await t.deleteArtist(a.id);
                router.push(`/w/${ws.id}/talent/artists`);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Something went wrong.");
              }
            }}
          >
            Delete artist
          </button>
        </div>
      )}
    </>
  );
}

function Prose({ text }: { text: string | null }) {
  return text ? <p className="whitespace-pre-line text-sm">{text}</p> : <p className="text-sm opacity-60">Nothing yet.</p>;
}
