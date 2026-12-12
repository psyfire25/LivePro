import { type ReactNode } from "react";

export function Card({
  title,
  children,
  href,
}: {
  title: string;
  children: ReactNode;
  href?: string;
}) {
  const className =
    "lp-card group block no-underline text-[var(--lp-fg)] transition-colors hover:border-[var(--lp-card-border-hover)]";
  const body = (
    <>
      <h2 className="mb-2 text-lg font-semibold">
        {title}
        {href && (
          <span className="ml-1 inline-block transition-transform group-hover:translate-x-1 motion-reduce:transform-none">
            -&gt;
          </span>
        )}
      </h2>
      <div className="m-0 text-sm opacity-70">{children}</div>
    </>
  );
  return href ? (
    <a className={className} href={href}>
      {body}
    </a>
  ) : (
    <div className={className}>{body}</div>
  );
}
