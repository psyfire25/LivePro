"use client";

import type { SalesReport } from "@livepro/core";
import { useMemo, useState } from "react";
import { Section } from "@/components/page";
import { humanize } from "@/lib/format";

export function ReportBody({ r, money, daily }: { r: SalesReport; money: (n: number) => string; daily: boolean }) {
  const maxPayment = Math.max(...r.byPayment.map((p) => p.totalMinor));
  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Takings" value={money(r.revenueMinor)} />
        <Stat label="Orders" value={r.orderCount.toLocaleString()} />
        <Stat label="Average order" value={money(r.averageMinor)} />
      </div>

      <Section title={daily ? "Takings by day" : "Takings by hour"}>
        <TakingsChart r={r} money={money} daily={daily} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="By payment">
          <ul className="space-y-3">
            {r.byPayment.map((p) => (
              <li key={p.payment} className="text-sm">
                <div className="mb-1 flex justify-between">
                  <span>{humanize(p.payment)}</span>
                  <span className="tabular-nums">
                    {money(p.totalMinor)} <span className="opacity-60">· {p.count}</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--lp-nav-hover)]">
                  <div className="h-2 rounded-full bg-[var(--lp-chart-1)]" style={{ width: `${(p.totalMinor / maxPayment) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Top sellers">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="opacity-60"><th className="py-1">Item</th><th className="text-right">Sold</th><th className="text-right">Takings</th></tr>
            </thead>
            <tbody>
              {r.topItems.map((i) => (
                <tr key={i.name} className="border-t border-[var(--lp-border)]">
                  <td className="py-1.5">{i.name}</td>
                  <td className="text-right tabular-nums">{i.quantity}</td>
                  <td className="text-right tabular-nums">{money(i.totalMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="lp-card">
      <div className="text-sm opacity-70">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/**
 * One series, so one colour and no legend. Bars are anchored to the baseline with
 * rounded tops and a 2px gap; each has a hover/focus tooltip, and the same
 * numbers are available as a table.
 */
function TakingsChart({ r, money, daily }: { r: SalesReport; money: (n: number) => string; daily: boolean }) {
  const [asTable, setAsTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const start = new Date(r.from);
    const end = new Date(r.to);
    const step = daily ? 86_400_000 : 3_600_000;
    const keyOf = (d: Date) => {
      const k = new Date(d);
      if (daily) k.setHours(0, 0, 0, 0);
      else k.setMinutes(0, 0, 0);
      return k.getTime();
    };
    const sums = new Map<number, { count: number; totalMinor: number }>();
    for (const h of r.byHour) {
      const k = keyOf(new Date(h.hour));
      const cur = sums.get(k) ?? { count: 0, totalMinor: 0 };
      cur.count += h.count;
      cur.totalMinor += h.totalMinor;
      sums.set(k, cur);
    }
    // Every slot in the range, so quiet periods show as gaps rather than vanishing.
    const out: { t: number; label: string; count: number; totalMinor: number }[] = [];
    for (let k = keyOf(start); k <= end.getTime(); k += step) {
      const d = new Date(k);
      out.push({
        t: k,
        label: daily ? d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) : d.toLocaleTimeString(undefined, { hour: "2-digit" }),
        ...(sums.get(k) ?? { count: 0, totalMinor: 0 }),
      });
    }
    // Today: trim empty hours before the first sale so the chart isn't mostly blank.
    if (!daily) {
      const first = out.findIndex((b) => b.count > 0);
      return first > 0 ? out.slice(Math.max(0, first - 1)) : out;
    }
    return out;
  }, [r, daily]);

  const max = Math.max(1, ...buckets.map((b) => b.totalMinor));
  const labelEvery = Math.ceil(buckets.length / 12);

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button className="text-xs underline opacity-70" onClick={() => setAsTable((v) => !v)}>
          {asTable ? "Show chart" : "Show as table"}
        </button>
      </div>
      {asTable ? (
        <table className="w-full text-left text-sm">
          <thead><tr className="opacity-60"><th className="py-1">{daily ? "Day" : "Hour"}</th><th className="text-right">Orders</th><th className="text-right">Takings</th></tr></thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.t} className="border-t border-[var(--lp-border)]">
                <td className="py-1">{b.label}</td>
                <td className="text-right tabular-nums">{b.count}</td>
                <td className="text-right tabular-nums">{money(b.totalMinor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative">
          <div className="flex h-48 items-end gap-[2px] border-b border-[var(--lp-border)]" onMouseLeave={() => setHover(null)}>
            {buckets.map((b, i) => (
              <div
                key={b.t}
                role="img"
                tabIndex={0}
                aria-label={`${b.label}: ${money(b.totalMinor)} from ${b.count} orders`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="flex h-full flex-1 items-end outline-none"
              >
                <div
                  className={`mx-auto w-full max-w-12 rounded-t-[4px] bg-[var(--lp-chart-1)] transition-opacity ${hover !== null && hover !== i ? "opacity-50" : ""}`}
                  style={{ height: `${(b.totalMinor / max) * 100}%`, minHeight: b.totalMinor ? 2 : 0 }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-[2px] text-[10px] opacity-60">
            {buckets.map((b, i) => (
              <span key={b.t} className="flex-1 truncate text-center">{i % labelEvery === 0 ? b.label : ""}</span>
            ))}
          </div>
          {hover !== null && buckets[hover] && (
            <div
              role="tooltip"
              className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-[var(--lp-border)] bg-[var(--lp-card-bg)] px-2 py-1 text-xs shadow"
              style={{ left: `${((hover + 0.5) / buckets.length) * 100}%` }}
            >
              <div className="font-semibold">{buckets[hover].label}</div>
              <div className="tabular-nums">{money(buckets[hover].totalMinor)}</div>
              <div className="opacity-70">{buckets[hover].count} orders</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
