"use client";

import { CONTRACT_FILE_ACCEPT, CONTRACT_FILE_MAX_BYTES, type Booking } from "@livepro/core";
import { useRef, useState } from "react";
import { Button } from "@repo/ui";
import { ErrorNote } from "@/components/page";
import { fmtDate } from "@/lib/format";
import { useTalent } from "./shared";

const fmtSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** A booking's contract documents: add, open and delete. Managers only. */
export function ContractFiles({ booking, onChange }: { booking: Booking; onChange: () => Promise<void> }) {
  const t = useTalent();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const files = booking.contractFiles ?? [];

  const fail = (e: unknown, otherwise: string) =>
    // A dropped connection surfaces as a TypeError with a cryptic message.
    setError(e instanceof Error && !(e instanceof TypeError) ? e.message : otherwise);

  async function add(file: File) {
    setError(undefined);
    if (file.size > CONTRACT_FILE_MAX_BYTES) return setError("Files can be up to 20 MB.");
    setUploading(true);
    try {
      await t.uploadContract(booking.id, file);
      await onChange();
    } catch (e) {
      fail(e, "The upload didn't finish. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function open(id: string) {
    setError(undefined);
    // Open the tab during the click, or phones block it as a pop-up.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await t.contractLink(id);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      tab?.close();
      fail(e, "Could not open the file.");
    }
  }

  async function remove(id: string, name: string) {
    if (!window.confirm(`Delete ${name}? This can't be undone.`)) return;
    setError(undefined);
    try {
      await t.deleteContract(id);
      await onChange();
    } catch (e) {
      fail(e, "Could not delete the file.");
    }
  }

  return (
    <section className="lp-card" aria-label={`Contract files for ${booking.artist.name}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Contract files</h3>
        <input
          ref={input}
          type="file"
          className="hidden"
          aria-label="Choose a contract file"
          accept={CONTRACT_FILE_ACCEPT}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be chosen again
            if (file) void add(file);
          }}
        />
        <Button type="button" variant="outline" className="h-8 px-3" disabled={uploading} onClick={() => input.current?.click()}>
          {uploading ? "Uploading…" : "Add file"}
        </Button>
      </div>
      <ErrorNote error={error} />
      {files.length === 0 ? (
        <p className="text-sm opacity-60">No files yet. PDF, Word or image, up to 20 MB. Only managers can see them.</p>
      ) : (
        <ul className="divide-y divide-[var(--lp-border)]">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <button className="block max-w-full truncate text-left underline" onClick={() => open(f.id)}>{f.name}</button>
                <span className="text-xs opacity-60">{fmtSize(f.size)} · {fmtDate(f.uploadedAt)}</span>
              </div>
              <button className="text-xs text-red-600 hover:underline" aria-label={`Delete ${f.name}`} onClick={() => remove(f.id, f.name)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
