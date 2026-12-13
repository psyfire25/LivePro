import React, { type ButtonHTMLAttributes, type PropsWithChildren } from "react";

type Variant = "primary" | "outline" | "ghost";

export function Button({
  variant = "primary",
  className = "",
  asChild = false,
  children,
  ...props
}: PropsWithChildren<{
  variant?: Variant;
  asChild?: boolean;
}> & ButtonHTMLAttributes<HTMLButtonElement>) {
  const base = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none h-9 px-3";
  const styles =
    variant === "primary"
      ? "bg-[var(--lp-fg)] text-[var(--lp-bg)] hover:opacity-90"
      : variant === "outline"
        ? "border border-[var(--lp-border)] hover:bg-[var(--lp-nav-hover)]"
        : "hover:bg-[var(--lp-nav-hover)]";

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{ className?: string }>;
    return React.cloneElement(child, {
      className: `${base} ${styles} ${className} ${child.props?.className ?? ""}`.trim(),
      ...props,
    });
  }

  return (
    <button className={`${base} ${styles} ${className}`} {...props}>
      {children}
    </button>
  );
}
