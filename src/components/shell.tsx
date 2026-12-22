"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { browser } from "react-dom";
import { Providers } from "@/components/providers";
import { Button, cx, Loading, Notice, StatusMark } from "@/components/ui";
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

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/projects", label: "Projects" },
  { href: "/incidents", label: "Incidents" },
  { href: "/settings", label: "Alerts & settings" },
  { href: "/system", label: "NexPulse health" },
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

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();
  const { me, workspace, select } = useWorkspace();
  const dashboard = useDashboard();
  const openIncidents = dashboard.data?.incidents.open ?? 0;
  const system = dashboard.data?.system;

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[15rem_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-ice focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <aside className="border-b border-line md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-5 pt-5 pb-4 md:pb-6">
          <Link href="/" className="text-[1.15rem] font-semibold tracking-[-0.02em]">
            Nex<span className="text-ice">Pulse</span>
          </Link>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={cx(
                "flex shrink-0 items-center justify-between rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors",
                isActive(pathname, item.href) ? "bg-raised text-text" : "text-muted hover:bg-panel hover:text-text",
              )}
            >
              {item.label}
              {item.href === "/incidents" && openIncidents > 0 && (
                <span className="ml-3 rounded-full bg-bad/20 px-2 text-xs text-bad">{openIncidents}</span>
              )}
              {item.href === "/system" && system && system.overall !== "operational" && (
                <StatusMark status={system.overall} className="ml-3" />
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden border-t border-line px-5 py-4 text-sm md:block">
          {me.workspaces.length > 1 ? (
            <select
              aria-label="Workspace"
              value={workspace.id}
              onChange={(event) => select(event.target.value)}
              className="mb-2 w-full rounded-md bg-ink px-2 py-1.5 ring-1 ring-line"
            >
              {me.workspaces.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          ) : (
            <p className="truncate">{workspace.name}</p>
          )}
          <p className="truncate text-muted">{auth.session?.email}</p>
          <button type="button" onClick={() => auth.signOut()} className="mt-2 text-muted underline-offset-4 hover:text-text hover:underline">
            Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="min-w-0 px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-[72rem]">{children}</div>
        <div className="mt-12 flex justify-between border-t border-line pt-4 text-sm text-muted md:hidden">
          <span className="truncate">{auth.session?.email}</span>
          <button type="button" onClick={() => auth.signOut()} className="underline-offset-4 hover:underline">
            Sign out
          </button>
        </div>
      </main>
    </div>
  );
}
