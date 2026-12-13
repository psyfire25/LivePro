import { cloneElement, isValidElement, useId, type ReactNode, type SelectHTMLAttributes } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm opacity-70">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </header>
  );
}

export function ErrorNote({ error }: { error: Error | string | undefined }) {
  if (!error) return null;
  return (
    <div role="alert" className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
      {typeof error === "string" ? error : error.message}
    </div>
  );
}

export function Loading() {
  return <p className="text-sm opacity-60">Loading…</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-[var(--lp-border)] p-6 text-center text-sm opacity-70">{children}</p>;
}

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="lp-card mb-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/**
 * A labelled form control. The label points at the control by id rather than
 * wrapping it: a <select> inside its <label> takes every option's text into
 * its accessible name.
 */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  const fallbackId = useId();
  const child = isValidElement<{ id?: string }>(children) ? children : null;
  const id = child?.props.id ?? fallbackId;
  return (
    <div className="block text-sm">
      <label htmlFor={id} className="mb-1 block font-medium opacity-80">{label}</label>
      {child ? cloneElement(child, { id }) : children}
    </div>
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  // Full width unless the caller sets a width (w-36 and w-full together: w-full wins).
  const width = /(^|\s)w-/.test(props.className ?? "") ? "" : "w-full";
  return (
    <select
      {...props}
      className={`h-9 ${width} rounded-md border border-[var(--lp-border)] bg-[var(--lp-card-bg)] px-3 text-sm text-[var(--lp-fg)] ${props.className ?? ""}`}
    />
  );
}

/** Shown on modules whose data isn't stored by the API yet. */
export function PreviewBanner() {
  return (
    <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      Preview: this module isn&apos;t connected to the API yet, so anything you add here is lost when you leave the page.
    </div>
  );
}
