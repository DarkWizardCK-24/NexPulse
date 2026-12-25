"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { BarList, Donut, type DonutSlice } from "@/components/charts";
import { Dialog, EndpointName, LinkButton, Loading, Notice, StatusMark } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, duration, ms, pct } from "@/lib/format";
import type { Dashboard, Incident, Page, Report, ReportRow } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export type Range = Report["range"];

/** Per-endpoint uptime and response time for a range (cached and shared between widgets). */
export function useReport(range: Range, enabled = true) {
  const { base } = useWorkspace();
  return useQuery({
    queryKey: ["report", base, range],
    queryFn: () => api<Report>(`${base}/monitoring/report`, { query: { range } }),
    enabled,
    refetchInterval: 60_000,
  });
}

export const uptimeText = (v: number | null | undefined) =>
  v === null || v === undefined ? "text-muted" : v >= 99.5 ? "text-ok" : v >= 95 ? "text-warn" : "text-bad";
export const uptimeBar = (v: number | null | undefined) =>
  v === null || v === undefined ? "bg-idle" : v >= 99.5 ? "bg-ok" : v >= 95 ? "bg-warn" : "bg-bad";

export type ProjectStats = {
  id: string;
  name: string;
  environment: string;
  monitors: number;
  checks: number;
  failed: number;
  uptime: number | null;
  avgMs: number | null;
};

/** Report rows summed up per project. */
export function byProject(rows: ReportRow[]): ProjectStats[] {
  const map = new Map<string, ProjectStats & { ok: number; totalMs: number }>();
  for (const r of rows) {
    const p = map.get(r.project_id) ?? {
      id: r.project_id,
      name: r.project_name,
      environment: r.environment,
      monitors: 0,
      checks: 0,
      failed: 0,
      ok: 0,
      totalMs: 0,
      uptime: null,
      avgMs: null,
    };
    const ok = r.up + r.slow;
    p.monitors += 1;
    p.checks += r.checks;
    p.failed += r.down;
    p.ok += ok;
    p.totalMs += (r.avg_ms ?? 0) * ok;
    map.set(r.project_id, p);
  }
  return [...map.values()].map(({ ok, totalMs, ...p }) => ({
    ...p,
    uptime: p.checks ? Math.round((ok * 100000) / p.checks) / 1000 : null,
    avgMs: ok ? Math.round(totalMs / ok) : null,
  }));
}

export function outcomeSlices(t: { up: number; slow: number; down: number }): DonutSlice[] {
  return [
    { key: "up", label: "Passed", count: t.up, color: "stroke-ok" },
    { key: "slow", label: "Slow", count: t.slow, color: "stroke-warn" },
    { key: "down", label: "Failed", count: t.down, color: "stroke-bad" },
  ];
}

export function statusSlices(t: { operational: number; degraded: number; failed: number; unknown: number; paused: number }): DonutSlice[] {
  return [
    { key: "operational", label: "Operational", count: t.operational, color: "stroke-ok" },
    { key: "degraded", label: "Degraded", count: t.degraded, color: "stroke-warn" },
    { key: "down", label: "Down", count: t.failed, color: "stroke-bad" },
    { key: "unknown", label: "Waiting", count: t.unknown, color: "stroke-idle" },
    { key: "paused", label: "Paused", count: t.paused, color: "stroke-line-strong" },
  ];
}

const shortName = (name: string) => name.replace(/^[A-Z]+ (?=\/)/, "");

export function endpointBars(rows: ReportRow[], metric: "uptime" | "avg", limit = 5) {
  const sorted =
    metric === "uptime"
      ? rows.filter((r) => r.uptime !== null).sort((a, b) => (a.uptime ?? 0) - (b.uptime ?? 0))
      : rows.filter((r) => r.avg_ms !== null).sort((a, b) => (b.avg_ms ?? 0) - (a.avg_ms ?? 0));
  return sorted.slice(0, limit).map((r) => ({
    key: r.monitor_id,
    href: `/monitors/${r.monitor_id}`,
    label: <EndpointName name={`${r.method} ${shortName(r.endpoint_name)}`} />,
    sub: r.project_name,
    value: metric === "uptime" ? r.uptime : r.avg_ms,
    display: metric === "uptime" ? pct(r.uptime) : ms(r.avg_ms),
    tone: metric === "uptime" ? uptimeBar(r.uptime) : "bg-ice",
  }));
}

// --- KPI detail dialogs ----------------------------------------------------------------------

export type Kpi = "uptime" | "response" | "incidents" | "monitors";

function Summary({ items }: { items: { label: string; value: React.ReactNode; tone?: string }[] }) {
  return (
    <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="rounded-lg bg-deep/50 px-3 py-2.5 ring-1 ring-line-soft">
          <dt className="text-[11px] text-muted">{i.label}</dt>
          <dd className={`mt-1 text-lg leading-none font-semibold tabular-nums ${i.tone ?? ""}`}>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 mb-3 text-xs font-medium tracking-wide text-muted uppercase first:mt-0">{children}</h3>;
}

/** The short summary behind each overview tile, with a link to the full report. */
export function KpiDialog({ kpi, onClose, dashboard }: { kpi: Kpi | null; onClose: () => void; dashboard: Dashboard }) {
  const { base } = useWorkspace();
  const report = useReport("24h", kpi !== null && kpi !== "incidents");
  const open = useQuery({
    queryKey: ["incidents", base, "active", "dialog"],
    queryFn: () => api<Page<Incident>>(`${base}/incidents`, { query: { status: "active", page_size: 5 } }),
    enabled: kpi === "incidents",
  });
  const t = dashboard.totals;
  const titles: Record<Kpi, [string, string]> = {
    uptime: ["Uptime, last 24 hours", "Share of checks that got the expected answer"],
    response: ["Response time, last 24 hours", "Average time to answer, across every monitored endpoint"],
    incidents: ["Incidents", "Outages that are open now, and the latest ones"],
    monitors: ["Monitors", "Every monitored endpoint by its current state"],
  };
  const [title, description] = kpi ? titles[kpi] : ["", ""];
  const link: Record<Kpi, [string, string]> = {
    uptime: ["/reports?sort=uptime", "Full uptime report"],
    response: ["/reports?sort=avg", "Full response time report"],
    incidents: ["/incidents", "All incidents"],
    monitors: ["/monitors", "All monitors"],
  };

  const body = () => {
    if (!kpi) return null;
    if (kpi === "incidents") {
      return (
        <>
          <Summary
            items={[
              { label: "Open now", value: dashboard.incidents.open, tone: dashboard.incidents.open ? "text-bad" : "text-ok" },
              { label: "Down endpoints", value: t.failed, tone: t.failed ? "text-bad" : undefined },
              { label: "Degraded", value: t.degraded, tone: t.degraded ? "text-warn" : undefined },
              { label: "Last outage", value: dashboard.incidents.recent[0] ? ago(dashboard.incidents.recent[0].started_at) : "None" },
            ]}
          />
          <SubHead>Open now</SubHead>
          {open.isPending ? (
            <Loading />
          ) : open.isError ? (
            <Notice tone="error">{errorText(open.error)}</Notice>
          ) : open.data.items.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <StatusMark status="operational" /> Nothing is down.
            </p>
          ) : (
            <IncidentList items={open.data.items} />
          )}
          <SubHead>Latest</SubHead>
          {dashboard.incidents.recent.length ? <IncidentList items={dashboard.incidents.recent} /> : <p className="text-sm text-muted">No outages recorded.</p>}
        </>
      );
    }
    if (report.isPending) return <Loading />;
    if (report.isError) return <Notice tone="error">{errorText(report.error)}</Notice>;
    const r = report.data;
    if (kpi === "uptime")
      return (
        <>
          <Summary
            items={[
              { label: "Uptime", value: pct(r.totals.uptime), tone: uptimeText(r.totals.uptime) },
              { label: "Checks", value: r.totals.checks },
              { label: "Failed", value: r.totals.down, tone: r.totals.down ? "text-bad" : undefined },
              { label: "Slow", value: r.totals.slow, tone: r.totals.slow ? "text-warn" : undefined },
            ]}
          />
          <SubHead>Check outcomes</SubHead>
          <Donut slices={outcomeSlices(r.totals)} label="Check outcomes, last 24 hours" centerLabel="checks" />
          <SubHead>Lowest uptime</SubHead>
          <BarList bars={endpointBars(r.monitors, "uptime")} max={100} label="Endpoints with the lowest uptime" />
        </>
      );
    if (kpi === "response")
      return (
        <>
          <Summary
            items={[
              { label: "Average", value: ms(r.totals.avg_ms) },
              { label: "Slowest single check", value: ms(r.totals.max_ms) },
              { label: "Slow checks", value: r.totals.slow, tone: r.totals.slow ? "text-warn" : undefined },
              { label: "Endpoints", value: r.totals.monitors },
            ]}
          />
          <SubHead>Slowest on average</SubHead>
          <BarList bars={endpointBars(r.monitors, "avg")} label="Slowest endpoints on average" />
          <SubHead>By project</SubHead>
          <BarList
            bars={byProject(r.monitors)
              .sort((a, b) => (b.avgMs ?? 0) - (a.avgMs ?? 0))
              .map((p) => ({ key: p.id, href: `/projects/${p.id}`, label: p.name, sub: p.environment, value: p.avgMs, display: ms(p.avgMs) }))}
            label="Average response time by project"
          />
        </>
      );
    // monitors
    const problems = r.monitors.filter((m) => m.status !== "operational" || m.paused).slice(0, 6);
    return (
      <>
        <Summary
          items={[
            { label: "Monitored", value: t.monitored },
            { label: "Answering", value: t.working, tone: "text-ok" },
            { label: "Down", value: t.failed, tone: t.failed ? "text-bad" : undefined },
            { label: "Registered", value: t.endpoints },
          ]}
        />
        <SubHead>Current state</SubHead>
        <Donut slices={statusSlices(t)} label="Monitors by current state" centerLabel="monitors" />
        <SubHead>Needs a look</SubHead>
        {problems.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <StatusMark status="operational" /> Every monitor is operational.
          </p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {problems.map((m) => (
              <li key={m.monitor_id}>
                <Link href={`/monitors/${m.monitor_id}`} className="flex items-center gap-3 py-2 text-sm hover:text-ice">
                  <StatusMark status={m.paused ? "paused" : m.status} />
                  <EndpointName name={`${m.method} ${shortName(m.endpoint_name)}`} className="min-w-0 flex-1 truncate" />
                  <span className="shrink-0 text-xs text-faint">{m.last_error ? m.last_error.slice(0, 40) : pct(m.uptime)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  };

  return (
    <Dialog
      open={kpi !== null}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        kpi && (
          <>
            {kpi === "monitors" && <LinkButton href="/reports">Full report</LinkButton>}
            <LinkButton href={link[kpi][0]} variant="primary">
              {link[kpi][1]}
            </LinkButton>
          </>
        )
      }
    >
      {body()}
    </Dialog>
  );
}

function IncidentList({ items }: { items: Incident[] }) {
  return (
    <ul className="divide-y divide-line-soft">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={`/incidents/${i.id}`} className="flex items-center gap-3 py-2 text-sm hover:text-ice">
            <StatusMark status={i.status === "resolved" ? "operational" : "down"} />
            <EndpointName name={i.endpoint_name} className="min-w-0 flex-1 truncate" />
            <span className="shrink-0 text-xs text-faint">
              {i.status === "resolved" ? `${duration(i.duration_seconds)}, ${ago(i.resolved_at)}` : `down ${duration(i.duration_seconds)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
