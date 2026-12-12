"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { SearchInput } from "./search-input";

export type NavItem = {
  href: string;
  label: string;
  icon?: ReactNode;
  active?: boolean;
};

/** Anything that renders like <a>: pass next/link's Link for client-side navigation. */
type LinkProps = {
  href: string;
  className?: string;
  title?: string;
  "aria-current"?: "page";
  children?: ReactNode;
};
export type LinkComponent = ComponentType<LinkProps>;

function PlainLink(props: LinkProps) {
  return <a {...props} />;
}

export function AdminShell({
  children,
  rightSlot,
  productNav = [],
  sideNav = [],
  appName = "LivePro",
  homeHref = "/",
  titleSlot,
  onSearch,
  linkComponent: Link = PlainLink,
}: {
  children: ReactNode;
  rightSlot?: ReactNode;
  productNav?: NavItem[]; // icon rail: one entry per module
  sideNav?: NavItem[]; // left sidebar navigation
  appName?: string;
  homeHref?: string;
  /** Replaces the plain app name in the top bar, e.g. with a workspace switcher. */
  titleSlot?: ReactNode;
  onSearch?: (query: string) => void;
  linkComponent?: LinkComponent;
}) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const getCookie = (name: string) => {
      const value = `; ${document.cookie}`;
      const parts = value.split(`; ${name}=`);
      if (parts.length === 2) return parts.pop()?.split(";").shift();
    };

    const stored =
      typeof window !== "undefined" ? getCookie("lp-theme") : null;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    const t: "light" | "dark" =
      stored === "dark" || (!stored && prefersDark) ? "dark" : "light";

    setTheme(t);

    if (typeof document !== "undefined") {
      if (t === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.removeAttribute("data-theme");
        document.documentElement.classList.remove("dark");
      }
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);

    if (typeof document !== "undefined") {
      if (next === "dark") {
        document.documentElement.setAttribute("data-theme", "dark");
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.removeAttribute("data-theme");
        document.documentElement.classList.remove("dark");
      }
      document.cookie = `lp-theme=${next}; path=/; max-age=31536000; SameSite=Lax`;
    }
  }

  return (
      <div
        className="ui:flex ui:flex-row ui:min-h-screen ui:text-[var(--lp-fg)]"
        style={{
          display: "flex",
          flexDirection: "row",
          background: "var(--lp-bg)",
        }}
      >
        {/* Global Sidebar (Icons) */}
        <aside
          className="ui:w-16 ui:flex-shrink-0 ui:bg-black ui:text-white ui:flex ui:flex-col ui:items-center ui:py-4 ui:gap-4 ui:z-50"
          style={{ display: "flex", flexDirection: "column" }}
        >
          <Link
            href={homeHref}
            className="ui:w-10 ui:h-10 ui:bg-white/10 ui:rounded-xl ui:flex ui:items-center ui:justify-center ui:font-bold ui:text-lg ui:mb-4 ui:no-underline ui:text-white hover:ui:bg-white/20 ui:transition-colors"
          >
            LP
          </Link>

          <nav
            className="ui:flex ui:flex-col ui:gap-2 ui:w-full ui:px-2"
            style={{ flexDirection: "column" }}
          >
            {productNav.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.active ? "page" : undefined}
                className={`ui:w-10 ui:h-10 ui:rounded-lg ui:flex ui:items-center ui:justify-center ui:text-xl ui:no-underline hover:ui:text-white hover:ui:bg-white/10 ui:transition-all ui:mx-auto ${l.active ? "ui:bg-white/15 ui:text-white" : "ui:text-white/70"}`}
                title={l.label}
              >
                {l.icon || l.label[0]}
              </Link>
            ))}
          </nav>

          <div className="ui:mt-auto ui:flex ui:flex-col ui:gap-3 ui:items-center">
            <button
              onClick={toggleTheme}
              className="ui:w-10 ui:h-10 ui:rounded-lg ui:flex ui:items-center ui:justify-center hover:ui:bg-white/10 ui:text-white/70 hover:ui:text-white ui:transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <div className="ui:w-8 ui:h-8 ui:rounded-full ui:bg-gradient-to-tr ui:from-purple-500 ui:to-pink-500" />
          </div>
        </aside>

        {/* Main Content Area */}
        <div
          className="ui:flex-1 ui:flex ui:flex-col ui:min-w-0"
          style={{ display: "flex", flexDirection: "column" }}
        >
          {/* Top Bar */}
          <header className="ui:h-14 ui:flex ui:items-center ui:justify-between ui:px-6 ui:sticky ui:top-0 ui:z-40 lp-header">
            <div className="ui:flex ui:items-center ui:gap-4 ui:flex-1">
              <div className="ui:flex ui:items-center ui:gap-3 ui:mr-4">
                {titleSlot ?? <span className="ui:font-semibold ui:text-lg">{appName}</span>}
              </div>

              {onSearch && <SearchInput onChange={onSearch} />}
            </div>
            <div className="ui:flex ui:items-center ui:gap-3">
              {rightSlot}
            </div>
          </header>

          {/* Content Body (with optional local sidebar) */}
          <div className="ui:flex-1 ui:flex ui:overflow-hidden ui:w-full">
            {/* Local Sidebar */}
            {sideNav.length > 0 && (
              <aside
                className="ui:w-60 ui:border-r ui:flex-shrink-0 ui:overflow-y-auto ui:hidden md:ui:block"
                style={{
                  background: "var(--lp-card-bg)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <nav className="ui:p-4 ui:space-y-1">
                  {sideNav.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      aria-current={l.active ? "page" : undefined}
                      className={`ui:flex ui:items-center ui:gap-3 ui:px-3 ui:py-2 ui:rounded-md ui:text-sm ui:font-medium hover:ui:bg-[var(--lp-nav-hover)] hover:ui:text-[var(--lp-fg)] ui:no-underline ui:transition-colors ${l.active ? "ui:bg-[var(--lp-nav-hover)] ui:text-[var(--lp-fg)]" : "ui:text-[var(--lp-nav-fg)]"}`}
                    >
                      {l.icon && (
                        <span className="ui:text-lg">{l.icon}</span>
                      )}
                      {l.label}
                    </Link>
                  ))}
                </nav>
              </aside>
            )}

            {/* Page Content */}
            <main
              className="ui:flex-1 ui:overflow-auto"
              style={{ background: "var(--lp-bg)" }}
            >
              <div className="lp-container ui:py-8">{children}</div>
            </main>
          </div>
        </div>
      </div>
  );
}