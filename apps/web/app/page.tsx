import { Show } from "@clerk/nextjs";
import { MODULES } from "@livepro/core";
import Link from "next/link";

const ICONS: Record<string, string> = { PRODUCTION: "🎬", STAFFING: "👥", TALENT: "🎤", FINANCE: "💰", TRADERS: "🛒" };

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-10">
      <nav className="flex items-center justify-between">
        <span className="text-lg font-semibold">LivePro</span>
        <div className="flex gap-3 text-sm">
          <Show when="signed-out">
            <Link href="/sign-in" className="rounded-md px-3 py-1.5 hover:bg-[var(--lp-nav-hover)]">Sign in</Link>
            <Link href="/sign-up" className="rounded-md bg-[var(--lp-fg)] px-3 py-1.5 text-[var(--lp-bg)]">Get started</Link>
          </Show>
          <Show when="signed-in">
            <Link href="/workspaces" className="rounded-md bg-[var(--lp-fg)] px-3 py-1.5 text-[var(--lp-bg)]">Open LivePro</Link>
          </Show>
        </div>
      </nav>

      <section className="py-20">
        <h1 className="max-w-3xl text-5xl font-bold tracking-tight">Everything behind a live event, in one place.</h1>
        <p className="mt-6 max-w-2xl text-lg opacity-75">
          Plan the run of show, staff the crew, book the talent, track the money and let your traders sell, all
          from one workspace on the web and on your phone.
        </p>
        <div className="mt-8">
          <Link href="/sign-up" className="rounded-md bg-[var(--lp-fg)] px-5 py-2.5 font-medium text-[var(--lp-bg)]">
            Create a workspace
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => (
          <div key={m.key} className="lp-card">
            <div className="text-2xl">{ICONS[m.key]}</div>
            <h2 className="mt-2 font-semibold">{m.label}</h2>
            <p className="mt-1 text-sm opacity-70">{m.description}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
