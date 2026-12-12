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
    "lp-card ui:group ui:block ui:no-underline ui:text-[var(--lp-fg)] ui:transition-colors hover:ui:border-[var(--lp-card-border-hover)]";
  const body = (
    <>
      <h2 className="ui:mb-2 ui:text-lg ui:font-semibold">
        {title}
        {href && (
          <span className="ui:ml-1 ui:inline-block ui:transition-transform group-hover:ui:translate-x-1 motion-reduce:ui:transform-none">
            -&gt;
          </span>
        )}
      </h2>
      <div className="ui:m-0 ui:text-sm ui:opacity-70">{children}</div>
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
