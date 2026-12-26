"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { Logo, LogoMark } from "@/components/logo";
import { Providers } from "@/components/providers";
import { Button, cx, Icon, type IconName, LiveDot, Loading, Notice, StatusMark } from "@/components/ui";
import { api, connectApi, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Dashboard } from "@/lib/types";
import { useTheme } from "@/lib/theme";
import { useMe, useWorkspace, WorkspaceProvider } from "@/lib/workspace";

/** Everything behind sign-in renders in the browser only: the session lives there. */
export function AppShell({ children }: { children: React.ReactNode }) {
  use(browser("The sign-in session is kept in the browser."));
  return (
    <Providers>
      <SignedIn>{children}</SignedIn>
    </Providers>
  );
}

function SignedIn({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Wire the token in during render, not in an effect: child components start their
  // requests in their own effects, which run before this component's effects.
  connectApi(auth.getToken, () => {
    void auth.signOut();
  });

  useEffect(() => {
    if (auth.ready && !auth.session) {
      queryClient.clear();
      router.replace("/login");
    }
  }, [auth.ready, auth.session, router, queryClient]);

  if (!auth.ready || !auth.session) return <Loading label="Checking your sign-in" />;
  return <LoadWorkspace>{children}</LoadWorkspace>;
}

function LoadWorkspace({ children }: { children: React.ReactNode }) {
  const me = useMe();
  if (me.isPending) return <Loading label="Opening your workspace" />;
  if (me.isError)
    return (
      <div className="mx-auto max-w-lg p-8">
        <Notice tone="error">
          <p className="font-medium">Couldn&apos;t open your workspace.</p>
          <p className="mt-1 text-muted">{errorText(me.error)}</p>
          <Button className="mt-3" onClick={() => me.refetch()}>
            Try again
          </Button>
        </Notice>
      </div>
    );
  return (
    <WorkspaceProvider me={me.data}>
      <Frame>{children}</Frame>
    </WorkspaceProvider>
  );
}

type NavItem = { href: string; label: string; icon: IconName };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Monitoring",
    items: [
      { href: "/", label: "Overview", icon: "overview" },
      { href: "/monitors", label: "Monitors", icon: "monitors" },
      { href: "/incidents", label: "Incidents", icon: "incidents" },
      { href: "/reports", label: "Reports", icon: "report" },
    ],
  },
  {
    group: "Configure",
    items: [
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/settings", label: "Alerts & settings", icon: "settings" },
    ],
  },
];

// Only platform admins see these groups (the API checks too: /api/admin and /api/system answer 403 to everyone else).
const ADMIN_NAV: { group: string; items: NavItem[] }[] = [
  { group: "Platform", items: [{ href: "/system", label: "NexPulse health", icon: "system" }] },
  {
    group: "Admin",
    items: [
      { href: "/admin", label: "Admin overview", icon: "shield" },
      { href: "/admin/users", label: "Users", icon: "users" },
      { href: "/admin/workspaces", label: "All workspaces", icon: "overview" },
      { href: "/admin/projects", label: "All projects", icon: "projects" },
      { href: "/admin/activity", label: "Activity log", icon: "activity" },
    ],
  },
];

const TITLES: [string, string][] = [
  ["/monitors", "Monitors"],
  ["/incidents", "Incidents"],
  ["/reports", "Reports"],
  ["/projects", "Projects"],
  ["/settings", "Alerts & settings"],
  ["/system", "NexPulse health"],
  ["/admin/users", "Users"],
  ["/admin/workspaces", "All workspaces"],
  ["/admin/projects", "All projects"],
  ["/admin/activity", "Activity log"],
  ["/admin", "Admin overview"],
];

function isActive(pathname: string, href: string) {
  // "/" and "/admin" are parents of other entries: match them exactly.
  if (href === "/" || href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function useDashboard() {
  const { base } = useWorkspace();
  return useQuery({
    queryKey: ["dashboard", base],
    queryFn: () => api<Dashboard>(`${base}/dashboard`),
    refetchInterval: 15_000,
  });
}

/** Re-renders every few seconds so "updated 20 s ago" stays true. */
function useNow(every = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

function freshness(updatedAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));
  if (seconds < 10) return "Updated just now";
  if (seconds < 60) return `Updated ${seconds} s ago`;
  return `Updated ${Math.round(seconds / 60)} min ago`;
}

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const auth = useAuth();
  const { me, workspace, select, visiting } = useWorkspace();
  const dashboard = useDashboard();
  const now = useNow();
  const search = useRef<HTMLInputElement>(null);
  const { theme, toggle } = useTheme();
  const openIncidents = dashboard.data?.incidents.open ?? 0;
  const system = dashboard.data?.system;
  const totals = dashboard.data?.totals;
  const email = auth.session?.email ?? "";
  const stale = dashboard.isError || (system !== undefined && !system.worker_running);
  const section = pathname === "/" ? "Overview" : (TITLES.find(([href]) => isActive(pathname, href))?.[1] ?? "");

  // "/" focuses the search, as in most consoles.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      search.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-md focus:bg-ice focus:px-3 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      <aside className="border-b border-line bg-deep md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <div className="flex h-14 items-center gap-2.5 px-5 md:border-b md:border-line-soft">
          <Link href="/" aria-label="NexPulse overview">
            <Logo live />
          </Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:gap-0 md:overflow-y-auto md:pt-4 md:pb-0">
          {(me.is_platform_admin ? [...NAV, ...ADMIN_NAV] : NAV).map((group) => (
            <div key={group.group} className="contents md:mb-5 md:block">
              <p className="hidden px-3 pb-1.5 text-[11px] font-medium tracking-wider text-faint uppercase md:block">{group.group}</p>
              <ul className="contents md:grid md:gap-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href} className="shrink-0">
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cx(
                          "group relative flex items-center gap-3 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
                          active ? "bg-raised text-text" : "text-muted hover:bg-panel hover:text-text",
                        )}
                      >
                        {active && <span aria-hidden className="absolute top-1.5 bottom-1.5 left-0 hidden w-0.5 rounded-full bg-ice md:block" />}
                        <Icon name={item.icon} className={cx("size-4", active ? "text-ice" : "text-faint group-hover:text-muted")} />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/incidents" && openIncidents > 0 && (
                          <span className="rounded-full bg-bad/15 px-1.5 text-[11px] font-medium text-bad ring-1 ring-inset ring-bad/30">{openIncidents}</span>
                        )}
                        {item.href === "/monitors" && totals && totals.failed + totals.degraded > 0 && (
                          <span className={cx("rounded-full px-1.5 text-[11px] font-medium ring-1 ring-inset", totals.failed ? "bg-bad/15 text-bad ring-bad/30" : "bg-warn/15 text-warn ring-warn/30")}>
                            {totals.failed + totals.degraded}
                          </span>
                        )}
                        {item.href === "/system" && system && system.overall !== "operational" && <StatusMark status={system.overall} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-auto hidden border-t border-line-soft p-3 md:block">
          <div className="mb-3 flex items-center gap-2 rounded-md bg-panel px-3 py-2 text-xs ring-1 ring-line-soft">
            <LiveDot tone={dashboard.isError ? "bad" : stale ? "warn" : "ok"} />
            <span className="text-muted">{dashboard.isError ? "API unreachable" : stale ? "Checker stopped" : "Checker running"}</span>
          </div>
          {me.workspaces.length > 1 || visiting ? (
            <select
              aria-label="Workspace"
              value={workspace.id}
              onChange={(event) => select(event.target.value)}
              className="mb-2 w-full rounded-md bg-panel px-2 py-1.5 text-sm ring-1 ring-line"
            >
              {visiting && <option value={workspace.id}>{workspace.name} (as admin)</option>}
              {me.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="mb-2 truncate px-1 text-xs text-faint">{workspace.name} workspace</p>
          )}
          <div className="flex items-center gap-2.5 px-1">
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-ice uppercase ring-1 ring-line">
              {email.slice(0, 1) || "?"}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm">{email}</span>
            <button
              type="button"
              onClick={() => auth.signOut()}
              aria-label="Sign out"
              title="Sign out"
              className="grid size-7 place-items-center rounded-md text-muted hover:bg-raised hover:text-text"
            >
              <Icon name="signout" className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-line-soft bg-ink/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-5 md:px-8">
            {/* On phones the sidebar sits right above this bar with the full logo, so the mark shows from md up. */}
            <div className="hidden min-w-0 shrink-0 items-center gap-3 text-sm md:flex">
              <Link href="/" aria-label="NexPulse overview" className="rounded-[25%] focus-visible:ring-2 focus-visible:ring-ice focus-visible:outline-none">
                <LogoMark className="size-7" />
              </Link>
              <span aria-hidden className="h-5 w-px bg-line" />
              <p className="flex min-w-0 items-center gap-2">
                <span className="hidden truncate text-faint lg:inline">{workspace.name}</span>
                <span className="hidden text-faint lg:inline">/</span>
                <span className="truncate font-medium">{section}</span>
              </p>
            </div>
            <form
              role="search"
              className="relative w-full max-w-sm md:ml-4 lg:ml-6"
              onSubmit={(event) => {
                event.preventDefault();
                const q = search.current?.value.trim() ?? "";
                router.push(q ? `/monitors?q=${encodeURIComponent(q)}` : "/monitors");
              }}
            >
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-faint" />
              <input
                ref={search}
                type="search"
                aria-label="Search monitors"
                placeholder="Search monitors"
                className="h-8 w-full rounded-md bg-panel pr-8 pl-8 text-sm ring-1 ring-line placeholder:text-faint hover:ring-line-strong focus:ring-2 focus:ring-ice focus:outline-none"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-line px-1.5 font-code text-[10px] text-faint sm:block">
                /
              </kbd>
            </form>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              {totals && totals.monitored > 0 && (
                <ul aria-label="Monitored endpoints" className="hidden items-center gap-1 text-xs sm:flex">
                  <Count status="operational" value={totals.working} label="working" />
                  <Count status="degraded" value={totals.degraded} label="having problems" />
                  <Count status="down" value={totals.failed} label="down" />
                </ul>
              )}
              <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
              <span className="hidden items-center gap-2 text-xs text-muted lg:flex">
                <LiveDot tone={dashboard.isError ? "bad" : stale ? "warn" : "ok"} />
                {dashboard.isError ? "Offline" : dashboard.dataUpdatedAt > 0 ? freshness(dashboard.dataUpdatedAt, now) : "Live"}
              </span>
              <button
                type="button"
                onClick={toggle}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Light theme" : "Dark theme"}
                className="grid size-8 place-items-center rounded-md text-muted ring-1 ring-line hover:bg-panel hover:text-text"
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Refresh now"
                title="Refresh now"
                onClick={() => void queryClient.invalidateQueries()}
                className="grid size-8 place-items-center rounded-md text-muted ring-1 ring-line hover:bg-panel hover:text-text"
              >
                <Icon name="refresh" className={cx("size-4", dashboard.isFetching && "animate-spin [animation-duration:900ms]")} />
              </button>
            </div>
          </div>
        </header>
        <main id="main" className="px-5 py-6 md:px-8 md:py-8">
          <div className="mx-auto max-w-[96rem]">
            {visiting && (
              <Notice tone="warn" className="mb-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p>
                    You&apos;re in someone else&apos;s workspace, <span className="font-medium">{workspace.name}</span>
                    {workspace.owner_email && <> (owned by {workspace.owner_email})</>}, as a platform admin. What you edit or
                    delete here changes it for its members.
                  </p>
                  <Button
                    onClick={() => {
                      select(me.personal_workspace_id);
                      router.push("/");
                    }}
                  >
                    Back to my workspace
                  </Button>
                </div>
              </Notice>
            )}
            {children}
          </div>
          <div className="mt-12 flex justify-between border-t border-line pt-4 text-sm text-muted md:hidden">
            <span className="truncate">{email}</span>
            <button type="button" onClick={() => auth.signOut()} className="underline-offset-4 hover:underline">
              Sign out
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

function Count({ status, value, label }: { status: "operational" | "degraded" | "down"; value: number; label: string }) {
  const tone = {
    operational: "text-text",
    degraded: value ? "text-warn" : "text-faint",
    down: value ? "bg-bad/12 text-bad ring-bad/30" : "text-faint",
  }[status];
  return (
    <li title={`${value} ${label}`}>
      <Link
        href={status === "operational" ? "/monitors" : `/monitors?status=${status}`}
        className={cx("inline-flex h-7 items-center gap-1.5 rounded-md px-2 tabular-nums ring-1 ring-line-soft hover:bg-panel", tone)}
      >
        <StatusMark status={status} className="size-2" />
        {value}
        <span className="sr-only">{label}</span>
      </Link>
    </li>
  );
}
