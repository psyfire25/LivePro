"use client";

import { Button } from "@repo/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Empty, ErrorNote, Loading, PageHeader } from "@/components/page";
import { useSearch } from "@/components/search-context";
import { useCan, useWorkspace } from "@/components/workspace-context";
import { useMoney } from "@/lib/money";
import { useAsync } from "@/lib/use-async";
import { ArtistForm, useTalent } from "@/modules/talent/shared";

export default function ArtistsPage() {
  const ws = useWorkspace();
  const t = useTalent();
  const router = useRouter();
  const money = useMoney();
  const isManager = useCan("MANAGER");
  const { query } = useSearch();
  const artists = useAsync(() => t.artists(), [t]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string>();

  if (artists.error) return <ErrorNote error={artists.error} />;
  if (!artists.data) return <Loading />;
  const q = query.trim().toLowerCase();
  const rows = artists.data.filter(
    (a) => !q || [a.name, a.genre, a.agent, a.homeCity].some((v) => v?.toLowerCase().includes(q)),
  );
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="Artists"
        subtitle="Everyone you book, with their riders and who to talk to."
        actions={isManager && !adding && <Button onClick={() => setAdding(true)}>Add artist</Button>}
      />
      <ErrorNote error={error} />
      {adding && (
        <ArtistForm
          onCancel={() => setAdding(false)}
          onSave={async (v) => {
            setError(undefined);
            try {
              const a = await t.createArtist(v);
              router.push(`/w/${ws.id}/talent/artists/${a.id}`);
              return true;
            } catch (e) {
              setError(e instanceof Error ? e.message : "Something went wrong.");
              return false;
            }
          }}
        />
      )}
      {rows.length === 0 ? (
        <Empty>{q ? "Nothing matches." : "No artists yet."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[var(--lp-border)]">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--lp-nav-hover)]">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Genre</th>
                <th className="p-2">Agent</th>
                <th className="p-2">Based in</th>
                <th className="p-2 text-right">Upcoming</th>
                {isManager && <th className="p-2 text-right">Usual fee</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const upcoming = a.bookings.filter((b) => new Date(b.event.startAt).getTime() > now).length;
                return (
                  <tr key={a.id} className="border-t border-[var(--lp-border)]">
                    <td className="p-2 font-medium">
                      <Link className="hover:underline" href={`/w/${ws.id}/talent/artists/${a.id}`}>{a.name}</Link>
                    </td>
                    <td className="p-2">{a.genre ?? "–"}</td>
                    <td className="p-2">{a.agent ?? "–"}</td>
                    <td className="p-2">{a.homeCity ?? "–"}</td>
                    <td className="p-2 text-right tabular-nums">{upcoming || "–"}</td>
                    {isManager && <td className="p-2 text-right tabular-nums">{a.defaultFeeMinor != null ? money(a.defaultFeeMinor) : "–"}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
