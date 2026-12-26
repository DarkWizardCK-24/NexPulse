"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BarList, Donut } from "@/components/charts";
import { MonitorActions } from "@/components/monitor";
import { endpointBars, outcomeSlices, statusSlices, uptimeText, useReport } from "@/components/reports";
import { useDashboard } from "@/components/shell";
import { Card, Code, cx, Empty, EndpointName, Icon, LinkButton, Loading, Method, Notice, PageHeader, Pager, Segmented, StatusPill, tdFlush, thFlush } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, interval, ms, until } from "@/lib/format";
import type { Monitor, Page, Status } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const PAGE_SIZE = 50;
type Filter = "all" | Status;
const FILTERS: Filter[] = ["all", "down", "degraded", "operational", "unknown"];

export default function MonitorsPage() {
  const { base } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const dashboard = useDashboard();
  const report = useReport("24h");
  const status = (FILTERS.find((f) => f === params.get("status")) ?? "all") as Filter;
  const project = params.get("project") ?? "";
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);
  const [page, setPage] = useState(1);

  // Keep the box in step when the top-bar search changes the URL.
  const [seenQ, setSeenQ] = useState(q);
  if (seenQ !== q) {
    setSeenQ(q);
    setText(q);
  }

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    setPage(1);
    router.replace(`/monitors${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  // Search as you type, after a short pause.
  useEffect(() => {
    if (text.trim() === q) return;
    const timer = setTimeout(() => setParam("q", text.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const monitors = useQuery({
    queryKey: ["monitors", base, "list", status, project, q, page],
    queryFn: () =>
      api<Page<Monitor>>(`${base}/monitors`, {
        query: { status: status === "all" ? undefined : status, project_id: project || undefined, q: q || undefined, page, page_size: PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });

  const t = dashboard.data?.totals;
  const counts: Record<Filter, number | undefined> = {
    all: t?.monitored,
    down: t?.failed,
    degraded: t?.degraded,
    operational: t?.working,
    unknown: t?.unknown,
  };

  return (
    <>
      <PageHeader
        title="Monitors"
        description="Every endpoint NexPulse checks, with the worst first. Updates every 15 seconds."
        actions={
          <LinkButton href="/projects" variant="quiet">
            Add monitors
          </LinkButton>
        }
      />

      {dashboard.data && dashboard.data.totals.monitored > 0 && (
        <div className="mb-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <Card title="Current state" actions={<span className="text-xs text-muted">{dashboard.data.totals.monitored} monitors</span>}>
            <Donut slices={statusSlices(dashboard.data.totals)} label="Monitors by current state" centerLabel="monitors" size={116} />
          </Card>
          <Card
            title="Checks · 24 h"
            actions={report.data && <span className={cx("text-xs font-medium", uptimeText(report.data.totals.uptime))}>{report.data.totals.uptime ?? "–"}% up</span>}
          >
            {report.data ? <Donut slices={outcomeSlices(report.data.totals)} label="Check outcomes, last 24 hours" centerLabel="checks" size={116} /> : <Loading />}
          </Card>
          <Card title="Slowest · 24 h" actions={<Link href="/reports?sort=avg" className="text-xs text-muted hover:text-ice">Report</Link>} className="md:col-span-2 xl:col-span-1">
            {report.data ? <BarList bars={endpointBars(report.data.monitors, "avg", 4)} label="Slowest endpoints, last 24 hours" /> : <Loading />}
          </Card>
        </div>
      )}

      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3">
          <div className="relative w-full max-w-xs">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              aria-label="Filter by path, name or address"
              placeholder="Filter by path, name or address"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-8 w-full rounded-md bg-deep pr-3 pl-8 text-sm ring-1 ring-inset ring-line placeholder:text-faint focus:ring-2 focus:ring-ice focus:outline-none"
            />
          </div>
          <Segmented
            label="Status"
            value={status}
            onChange={(v) => setParam("status", v)}
            options={[
              { id: "all", label: "All", count: counts.all },
              { id: "down", label: "Down", count: counts.down, tone: "text-bad" },
              { id: "degraded", label: "Problems", count: counts.degraded, tone: "text-warn" },
              { id: "operational", label: "Working", count: counts.operational, tone: "text-ok" },
              { id: "unknown", label: "Waiting", count: counts.unknown },
            ]}
          />
          {dashboard.data && dashboard.data.projects.length > 1 && (
            <select
              aria-label="Project"
              value={project}
              onChange={(e) => setParam("project", e.target.value)}
              className="h-8 rounded-md bg-deep pr-8 pl-2.5 text-sm ring-1 ring-inset ring-line hover:ring-line-strong focus:ring-2 focus:ring-ice focus:outline-none"
            >
              <option value="">All projects</option>
              {dashboard.data.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.environment})
                </option>
              ))}
            </select>
          )}
          {monitors.data && <span className="ml-auto text-xs text-faint">{monitors.data.total} shown</span>}
        </div>

        {monitors.isPending ? (
          <Loading />
        ) : monitors.isError ? (
          <div className="p-5">
            <Notice tone="error">{errorText(monitors.error)}</Notice>
          </div>
        ) : monitors.data.total === 0 ? (
          <div className="p-5">
            <Empty title={q || status !== "all" || project ? "No monitors match" : "Nothing is being checked yet"}>
              {q || status !== "all" || project
                ? "Try another filter."
                : "Open a project and turn on monitoring for the endpoints you care about."}
            </Empty>
          </div>
        ) : (
          <div className={cx("overflow-x-auto transition-opacity", monitors.isPlaceholderData && "opacity-60")}>
            <table className="w-full min-w-[60rem] text-sm">
              <thead>
                <tr>
                  <th className={thFlush}>Status</th>
                  <th className={thFlush}>Endpoint</th>
                  <th className={thFlush}>Project</th>
                  <th className={cx(thFlush, "text-right")}>HTTP</th>
                  <th className={cx(thFlush, "w-44")}>Response</th>
                  <th className={thFlush}>Last check</th>
                  <th className={thFlush}>Schedule</th>
                  <th className={thFlush}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {monitors.data.items.map((m) => (
                  <MonitorRow key={m.id} m={m} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {monitors.data && <Pager page={page} pageSize={PAGE_SIZE} total={monitors.data.total} onPage={setPage} />}
    </>
  );
}

function MonitorRow({ m }: { m: Monitor }) {
  const slow = m.last_response_ms !== null && m.last_response_ms > m.degraded_after_ms;
  const fill = m.last_response_ms !== null ? Math.min(100, (m.last_response_ms / m.timeout_ms) * 100) : 0;
  const httpOk = m.last_http_status !== null && m.last_http_status === m.expected_status;
  return (
    <tr className={cx("relative transition-colors hover:bg-raised/40", m.status === "down" && !m.paused && "bg-bad/[0.04]")}>
      <td className={cx(tdFlush, "relative w-40")}>
        {m.status === "down" && !m.paused && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-bad" />}
        <StatusPill status={m.status} paused={m.paused} />
      </td>
      <td className={cx(tdFlush, "max-w-[28rem]")}>
        <Link href={`/monitors/${m.id}`} className="flex items-baseline gap-2 hover:text-ice">
          <Method method={m.method} />
          <EndpointName name={m.endpoint_name.replace(/^[A-Z]+ (?=\/)/, "")} className="truncate" />
        </Link>
        <Code className="mt-0.5 block truncate text-[11px] text-faint">{m.url}</Code>
        {m.last_error && m.status !== "operational" && <span className="mt-0.5 block truncate text-xs text-bad/90">{m.last_error}</span>}
      </td>
      <td className={tdFlush}>
        <span className="block truncate">{m.project_name}</span>
        <span className="block text-xs text-faint capitalize">{m.environment}</span>
      </td>
      <td className={cx(tdFlush, "text-right font-code text-[13px]", m.last_http_status === null ? "text-faint" : httpOk ? "text-ok" : "text-bad")}>
        {m.last_http_status ?? "—"}
      </td>
      <td className={tdFlush}>
        <span className={cx("block tabular-nums", slow ? "text-warn" : m.last_response_ms === null ? "text-faint" : "text-text")}>
          {m.last_response_ms !== null ? ms(m.last_response_ms) : "—"}
        </span>
        <span aria-hidden className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-line-soft">
          <span className={cx("block h-full rounded-full", slow ? "bg-warn" : "bg-ice/70")} style={{ width: `${Math.max(fill, m.last_response_ms !== null ? 2 : 0)}%` }} />
        </span>
      </td>
      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>
        {ago(m.last_checked_at)}
        {m.consecutive_failures > 0 && <span className="block text-xs text-bad">{m.consecutive_failures} failed in a row</span>}
      </td>
      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>
        {interval(m.interval_seconds)}
        <span className="block text-xs text-faint">{m.paused ? "Paused" : `Next ${until(m.next_check_at).toLowerCase()}`}</span>
      </td>
      <td className={cx(tdFlush, "text-right")}>
        <MonitorActions monitor={m} />
      </td>
    </tr>
  );
}
