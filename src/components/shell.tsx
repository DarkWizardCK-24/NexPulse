"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Providers } from "@/components/providers";
import { Button, cx, Icon, type IconName, LiveDot, Loading, Notice, StatusMark } from "@/components/ui";
import { api, connectApi, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Dashboard } from "@/lib/types";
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

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/projects", label: "Projects", icon: "projects" },
  { href: "/incidents", label: "Incidents", icon: "incidents" },
  { href: "/settings", label: "Alerts & settings", icon: "settings" },
  { href: "/system", label: "NexPulse health", icon: "system" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function useDashboard() {
  const { base } = useWorkspace();
  return useQuery({
    queryKey: ["dashboard", base],
    queryFn: () => api<Dashboard>(`${base}/dashboard`),
    refetchInterval: 30_000,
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
  const auth = useAuth();
  const { me, workspace, select } = useWorkspace();
  const dashboard = useDashboard();
  const now = useNow();
  const openIncidents = dashboard.data?.incidents.open ?? 0;
  const system = dashboard.data?.system;
  const totals = dashboard.data?.totals;
  const email = auth.session?.email ?? "";
  const stale = dashboard.isError || (system !== undefined && !system.worker_running);

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[16rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:rounded-md focus:bg-ice focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <aside className="border-b border-line bg-deep md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4 md:pb-7">
          <Link href="/" className="flex items-center gap-2.5 text-[1.1rem] font-semibold tracking-[-0.02em]">
            <span className="grid size-8 place-items-center rounded-lg bg-ice/10 text-ice ring-1 ring-ice/30">
              <Icon name="pulse" className="size-[18px]" />
            </span>
            <span>
              Nex<span className="text-ice">Pulse</span>
            </span>
          </Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group relative flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  active ? "bg-raised text-text" : "text-muted hover:bg-panel hover:text-text",
                )}
              >
                {active && <span aria-hidden className="absolute top-2 bottom-2 left-0 hidden w-0.5 rounded-full bg-ice md:block" />}
                <Icon name={item.icon} className={cx(active ? "text-ice" : "text-faint group-hover:text-muted")} />
                <span className="flex-1">{item.label}</span>
                {item.href === "/incidents" && openIncidents > 0 && (
                  <span className="rounded-full bg-bad/15 px-2 text-xs font-medium text-bad ring-1 ring-inset ring-bad/30">{openIncidents}</span>
                )}
                {item.href === "/system" && system && system.overall !== "operational" && <StatusMark status={system.overall} />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden p-3 md:block">
          <div className="rounded-xl bg-panel p-3 ring-1 ring-line">
            {me.workspaces.length > 1 ? (
              <select
                aria-label="Workspace"
                value={workspace.id}
                onChange={(event) => select(event.target.value)}
                className="mb-3 w-full rounded-lg bg-deep px-2 py-1.5 text-sm ring-1 ring-line"
              >
                {me.workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mb-3 truncate text-xs text-muted">{workspace.name} workspace</p>
            )}
            <div className="flex items-center gap-2.5">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-ice uppercase ring-1 ring-line">
                {email.slice(0, 1) || "?"}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{email}</span>
              <button
                type="button"
                onClick={() => auth.signOut()}
                aria-label="Sign out"
                title="Sign out"
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-text"
              >
                <Icon name="signout" className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <div className="sticky top-0 z-10 border-b border-line-soft bg-ink/85 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[76rem] items-center justify-between gap-4 px-5 md:px-10">
            <div className="flex min-w-0 items-center gap-2.5 text-sm">
              <LiveDot tone={dashboard.isError ? "bad" : stale ? "warn" : "ok"} />
              <span className="font-medium">{dashboard.isError ? "Can't reach NexPulse" : stale ? "Checks paused" : "Live"}</span>
              {dashboard.dataUpdatedAt > 0 && <span className="hidden truncate text-muted sm:inline">{freshness(dashboard.dataUpdatedAt, now)}</span>}
            </div>
            {totals && totals.monitored > 0 && (
              <ul aria-label="Monitored endpoints" className="flex items-center gap-1.5 text-xs">
                <li className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 ring-1 ring-line" title="Working">
                  <StatusMark status="operational" className="size-2" />
                  {totals.working}
                  <span className="sr-only">working</span>
                </li>
                {totals.degraded > 0 && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-panel px-2.5 py-1 ring-1 ring-line" title="Having problems">
                    <StatusMark status="degraded" className="size-2" />
                    {totals.degraded}
                    <span className="sr-only">having problems</span>
                  </li>
                )}
                {totals.failed > 0 && (
                  <li className="inline-flex items-center gap-1.5 rounded-full bg-bad/12 px-2.5 py-1 text-bad ring-1 ring-bad/30" title="Down">
                    <StatusMark status="down" className="size-2" />
                    {totals.failed}
                    <span className="sr-only">down</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
        <main id="main" className="px-5 py-8 md:px-10 md:py-10">
          <div className="mx-auto max-w-[76rem]">{children}</div>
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
