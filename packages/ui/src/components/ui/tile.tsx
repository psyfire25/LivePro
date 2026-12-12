import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

export function Tile({
  title,
  subtitle,
  selected,
  className = "",
  ...props
}: PropsWithChildren<{
  title: string;
  subtitle?: string;
  selected?: boolean;
}> & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`lp-card text-left p-4 rounded-xl border transition-all shadow-sm hover:shadow hover:-translate-y-0.5 ${
        selected ? "ring-2 ring-black/20" : ""
      } ${className}`}
      {...props}
    >
      <div className="text-base font-semibold mb-1">{title}</div>
      {subtitle ? (
        <div className="text-sm opacity-70">{subtitle}</div>
      ) : null}
    </button>
  );
}
