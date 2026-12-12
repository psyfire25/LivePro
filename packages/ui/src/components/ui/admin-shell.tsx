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
        className="flex flex-row min-h-screen text-[var(--lp-fg)]"
        style={{
          display: "flex",
          flexDirection: "row",
          background: "var(--lp-bg)",
        }}
      >
        {/* Global Sidebar (Icons) */}
        <aside
          className="w-16 flex-shrink-0 bg-black text-white flex flex-col items-center py-4 gap-4 z-50"
          style={{ display: "flex", flexDirection: "column" }}
        >
          <Link
            href={homeHref}
            className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center font-bold text-lg mb-4 no-underline text-white hover:bg-white/20 transition-colors"
          >
            LP
          </Link>

          <nav
            className="flex flex-col gap-2 w-full px-2"
            style={{ flexDirection: "column" }}
          >
            {productNav.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={l.active ? "page" : undefined}
                className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl no-underline hover:text-white hover:bg-white/10 transition-all mx-auto ${l.active ? "bg-white/15 text-white" : "text-white/70"}`}
                title={l.label}
              >
                {l.icon || l.label[0]}
              </Link>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-3 items-center">
            <button
              onClick={toggleTheme}
              className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 text-white/70 hover:text-white transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500" />
          </div>
        </aside>

        {/* Main Content Area */}
        <div
          className="flex-1 flex flex-col min-w-0"
          style={{ display: "flex", flexDirection: "column" }}
        >
          {/* Top Bar */}
          <header className="h-14 flex items-center justify-between px-6 sticky top-0 z-40 lp-header">
            <div className="flex items-center gap-4 flex-1">
              <div className="flex items-center gap-3 mr-4">
                {titleSlot ?? <span className="font-semibold text-lg">{appName}</span>}
              </div>

              {onSearch && <SearchInput onChange={onSearch} />}
            </div>
            <div className="flex items-center gap-3">
              {rightSlot}
            </div>
          </header>

          {/* Content Body (with optional local sidebar) */}
          <div className="flex-1 flex overflow-hidden w-full">
            {/* Local Sidebar */}
            {sideNav.length > 0 && (
              <aside
                className="w-60 border-r flex-shrink-0 overflow-y-auto hidden md:block"
                style={{
                  background: "var(--lp-card-bg)",
                  borderColor: "var(--lp-border)",
                }}
              >
                <nav className="p-4 space-y-1">
                  {sideNav.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      aria-current={l.active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium hover:bg-[var(--lp-nav-hover)] hover:text-[var(--lp-fg)] no-underline transition-colors ${l.active ? "bg-[var(--lp-nav-hover)] text-[var(--lp-fg)]" : "text-[var(--lp-nav-fg)]"}`}
                    >
                      {l.icon && (
                        <span className="text-lg">{l.icon}</span>
                      )}
                      {l.label}
                    </Link>
                  ))}
                </nav>
              </aside>
            )}

            {/* Page Content */}
            <main
              className="flex-1 overflow-auto"
              style={{ background: "var(--lp-bg)" }}
            >
              <div className="lp-container py-8">{children}</div>
            </main>
          </div>
        </div>
      </div>
  );
}