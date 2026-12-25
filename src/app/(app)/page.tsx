"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BarList, Distribution, Donut, ResponseChart, Sparkline } from "@/components/charts";
import { beatsFromSeries } from "@/components/pulse";
import { type Kpi, KpiDialog, outcomeSlices, statusSlices, uptimeBar, useReport } from "@/components/reports";
import { useDashboard } from "@/components/shell";
import {
  Card,
  CardLink,
  cx,
  Empty,
  EndpointName,
  Icon,
  LinkButton,
  LiveDot,
  Loading,
  Meter,
  Method,
  Notice,
  Stat,
  StatusMark,
  StatusPill,
  statusTextColor,
} from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, duration, ms, pct, plural, STATUS_TEXT } from "@/lib/format";
import type { Dashboard, Monitor, Page, Status } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

function uptimeTone(value: number | null): string {
  if (value === null) return "text-muted";
  return value >= 99.5 ? "text-ok" : value >= 95 ? "text-warn" : "text-bad";
}

/** The monitors most worth a look right now: the API lists the worst first. */
function WatchList() {
  const { base } = useWorkspace();
  const monitors = useQuery({
    queryKey: ["monitors", base, "watch"],
    queryFn: () => api<Page<Monitor>>(`${base}/monitors`, { query: { page_size: 6 } }),
    refetchInterval: 15_000,
  });
  const items = monitors.data?.items ?? [];
  const troubled = items.filter((m) => !m.paused && (m.status === "down" || m.status === "degraded")).length;
  return (
    <Card
      title={troubled ? "Needs attention" : "Monitors"}
      description={troubled ? `${plural(troubled, "endpoint")} failing or slow` : "Worst first, all passing"}
      actions={<CardLink href="/monitors">All monitors</CardLink>}
      flush
    >
      {monitors.isPending ? (
        <Loading />
      ) : monitors.isError ? (
        <div className="p-5">
          <Notice tone="error">{errorText(monitors.error)}</Notice>
        </div>
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.map((m) => (
            <li key={m.id}>
              <Link href={`/monitors/${m.id}`} className="flex items-center gap-3 px-5 py-2.5 transition-colors hover:bg-raised/50">
                <StatusMark status={m.paused ? "paused" : m.status} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <Method method={m.method} />
                    <EndpointName name={m.endpoint_name.replace(/^[A-Z]+ (?=\/)/, "")} className="truncate" />
                  </span>
                  <span className="block truncate text-xs text-faint">{m.project_name}</span>
                </span>
                <span className="text-right text-xs tabular-nums">
                  <span className={cx("block", m.last_response_ms !== null && m.last_response_ms > m.degraded_after_ms ? "text-warn" : "text-text")}>
                    {m.last_response_ms !== null ? ms(m.last_response_ms) : "—"}
                  </span>
                  <span className="block text-faint">{ago(m.last_checked_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function headline(d: Dashboard): { text: string; tone: string } {
  const t = d.totals;
  if (t.failed > 0) return { text: `${t.failed} of ${plural(t.monitored, "endpoint")} ${t.failed === 1 ? "is" : "are"} down.`, tone: "text-bad" };
  if (t.degraded > 0)
    return { text: `${plural(t.degraded, "endpoint")} ${t.degraded === 1 ? "is" : "are"} having problems.`, tone: "text-warn" };
  if (t.unknown > 0 && t.unknown === t.monitored - t.paused) return { text: "Waiting for the first checks.", tone: "text-text" };
  if (t.working === 0) return { text: "Every monitored endpoint is paused.", tone: "text-muted" };
  return { text: t.working === 1 ? "Your monitored endpoint is working." : `All ${t.working} monitored endpoints are working.`, tone: "text-text" };
}

export default function OverviewPage() {
  const { me } = useWorkspace();
  const dashboard = useDashboard();
  const [kpi, setKpi] = useState<Kpi | null>(null);
  const report = useReport("24h");
  if (dashboard.isPending) return <Loading />;
  if (dashboard.isError) return <Notice tone="error">{errorText(dashboard.error)}</Notice>;
  const d = dashboard.data;

  if (d.totals.projects === 0) {
    return (
      <>
        <h1 className="sr-only">Overview</h1>
        <Empty
          title="Add the first API you want to watch"
          action={
            <LinkButton href="/projects?new=1" variant="primary">
              Add an API
            </LinkButton>
          }
        >
          Give it a name and its base URL, then import its endpoints from a FastAPI, OpenAPI or Postman file.
          NexPulse checks them every few minutes and emails you when one goes down.
        </Empty>
      </>
    );
  }

  if (d.totals.monitored === 0) {
    return (
      <>
        <h1 className="sr-only">Overview</h1>
        <Empty
          title="Nothing is being checked yet"
          action={
            <LinkButton href="/projects" variant="primary">
              Choose endpoints to monitor
            </LinkButton>
          }
        >
          You have {plural(d.totals.projects, "project")} and {plural(d.totals.endpoints, "endpoint")}. Turn on monitoring for
          the GET endpoints you care about, and their health shows up here.
        </Empty>
      </>
    );
  }

  const { text, tone } = headline(d);
  const beats = beatsFromSeries(d.response_time_24h);
  const active = d.incidents.recent.filter((i) => i.status !== "resolved");
  const overall: Status = d.totals.failed > 0 ? "down" : d.totals.degraded > 0 ? "degraded" : d.totals.working > 0 ? "operational" : "unknown";
  const lastOutage = d.incidents.recent[0];
  const banner = {
    down: "border-bad/40 bg-bad/[0.07]",
    degraded: "border-warn/40 bg-warn/[0.06]",
    operational: "border-ok/30 bg-ok/[0.05]",
    unknown: "border-line bg-panel",
  }[overall];

  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <section className={cx("flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border px-5 py-4", banner)}>
        <span
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-lg ring-1",
            overall === "down" ? "bg-bad/15 text-bad ring-bad/30" : overall === "degraded" ? "bg-warn/15 text-warn ring-warn/30" : "bg-ok/12 text-ok ring-ok/25",
          )}
        >
          <Icon name={overall === "operational" ? "shield" : "alert"} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cx("text-lg leading-tight font-semibold tracking-[-0.01em]", tone)}>{text}</p>
          <p className="mt-0.5 text-sm text-muted">
            {plural(d.totals.monitored, "monitored endpoint")} across {plural(d.totals.projects, "project")}
            {d.totals.paused > 0 && `, ${d.totals.paused} paused`}
          </p>
        </div>
        <div className="flex gap-2">
          {d.incidents.open > 0 && (
            <LinkButton href="/incidents" variant="danger">
              {plural(d.incidents.open, "open incident")}
            </LinkButton>
          )}
          <LinkButton href={overall === "operational" ? "/monitors" : `/monitors?status=${overall}`}>View monitors</LinkButton>
        </div>
      </section>

      {!d.system.worker_running && (
        <Notice tone="warn" className="mt-4">
          Background checks aren&apos;t running, so these results are getting older.{" "}
          {me.is_platform_admin && (
            <Link href="/system" className="underline underline-offset-4">
              See NexPulse health
            </Link>
          )}
        </Notice>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat onOpen={() => setKpi("uptime")} label="Uptime · 24 h" icon="shield" value={pct(d.uptime_24h)} tone={uptimeTone(d.uptime_24h)} sub="checks that passed">
          <Sparkline values={beats.map((b) => b.uptime)} className="h-8 w-full" tone="ok" />
        </Stat>
        <Stat onOpen={() => setKpi("response")} label="Avg response · 24 h" icon="bolt" value={ms(d.avg_response_ms_24h)} sub="mean across all checks">
          <Sparkline values={beats.map((b) => b.avgMs)} className="h-8 w-full" floor={0} />
        </Stat>
        <Stat
          onOpen={() => setKpi("incidents")}
          label="Open incidents"
          icon="incidents"
          value={d.incidents.open}
          tone={d.incidents.open > 0 ? "text-bad" : "text-text"}
          sub={lastOutage ? `Last outage ${ago(lastOutage.started_at).toLowerCase()}` : "No outages recorded"}
        >
          <div className="flex items-center gap-2 text-xs text-muted">
            {d.incidents.open > 0 ? <LiveDot tone="bad" /> : <StatusMark status="operational" className="size-2" />}
            {d.incidents.open > 0 ? "Needs attention" : "All clear"}
          </div>
        </Stat>
        <Stat onOpen={() => setKpi("monitors")} label="Monitors" icon="monitors" value={<>{d.totals.working}<span className="text-base font-medium text-faint"> / {d.totals.monitored} up</span></>} sub={`${d.totals.endpoints} endpoints registered`}>
          <Distribution
            slices={[
              { key: "up", label: "up", count: d.totals.working, color: "bg-ok" },
              { key: "deg", label: "slow", count: d.totals.degraded, color: "bg-warn" },
              { key: "down", label: "down", count: d.totals.failed, color: "bg-bad" },
              { key: "wait", label: "waiting", count: d.totals.unknown, color: "bg-idle" },
              { key: "paused", label: "paused", count: d.totals.paused, color: "bg-line" },
            ]}
          />
        </Stat>
      </dl>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <Card
          title="Response time"
          description="Average per hour across every monitored endpoint, last 24 hours"
          actions={
            <span className="flex items-center gap-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-0.5 w-3 rounded-full bg-ice" /> Avg response
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 rounded-[2px] bg-ok/80" /> Uptime per hour
              </span>
            </span>
          }
        >
          <ResponseChart beats={beats} height={270} label="Average response time and uptime of all monitored endpoints over the last 24 hours" />
        </Card>
        <WatchList />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Monitor status" description="Every monitored endpoint by its current state" actions={<CardLink href="/monitors">Monitors</CardLink>}>
          <Donut slices={statusSlices(d.totals)} label="Monitors by current state" centerLabel="monitors" />
        </Card>
        <Card title="Check outcomes · 24 h" description="Every check run in the last 24 hours" actions={<CardLink href="/reports">Report</CardLink>}>
          {report.data ? (
            <Donut slices={outcomeSlices(report.data.totals)} label="Check outcomes, last 24 hours" centerLabel="checks" />
          ) : report.isError ? (
            <Notice tone="error">{errorText(report.error)}</Notice>
          ) : (
            <Loading />
          )}
        </Card>
        <Card title="Uptime by project · 24 h" description="Lowest first" actions={<CardLink href="/projects">Projects</CardLink>} className="md:col-span-2 xl:col-span-1">
          <BarList
            label="Uptime by project, last 24 hours"
            max={100}
            empty="No checks yet"
            bars={d.projects
              .filter((p) => p.monitored > 0)
              .sort((a, b) => (a.uptime_24h ?? 101) - (b.uptime_24h ?? 101))
              .slice(0, 6)
              .map((p) => ({
                key: p.id,
                href: `/projects/${p.id}`,
                label: p.name,
                sub: `${p.environment} · ${p.monitored} monitored`,
                value: p.uptime_24h,
                display: pct(p.uptime_24h),
                tone: uptimeBar(p.uptime_24h),
              }))}
          />
        </Card>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Projects" actions={<CardLink href="/projects">All projects</CardLink>} flush>
          <ul className="divide-y divide-line-soft">
            {d.projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-raised/50 sm:grid-cols-[1fr_auto_7rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    <StatusMark status={p.status} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-faint">
                        <span className="capitalize">{p.environment}</span> · {p.monitored} of {plural(p.endpoints, "endpoint")} watched
                      </span>
                    </span>
                  </span>
                  <StatusPill status={p.status}>
                    {p.status === "down" ? `${p.down} down` : p.status === "degraded" ? `${p.degraded} with problems` : undefined}
                  </StatusPill>
                  <span className="col-span-2 sm:col-span-1">
                    {p.monitored > 0 ? (
                      <>
                        <span className="block text-right text-xs text-muted tabular-nums">{pct(p.uptime_24h)}</span>
                        <Meter value={p.uptime_24h} className="mt-1" />
                      </>
                    ) : (
                      <span className="block text-right text-xs text-faint">Not watched</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid content-start gap-5">
          <Card
            title={active.length ? "Happening now" : "Recent incidents"}
            actions={<CardLink href="/incidents">All incidents</CardLink>}
            flush
          >
            {d.incidents.recent.length === 0 ? (
              <p className="flex items-center gap-2.5 px-5 py-4 text-sm text-muted">
                <StatusMark status="operational" />
                No outages recorded. When an endpoint goes down, it shows up here.
              </p>
            ) : (
              <ul className="divide-y divide-line-soft">
                {d.incidents.recent.map((incident) => {
                  const live = incident.status !== "resolved";
                  return (
                    <li key={incident.id} className="relative">
                      {live && <span aria-hidden className="absolute top-0 bottom-0 left-0 w-0.5 bg-bad" />}
                      <Link href={`/incidents/${incident.id}`} className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-raised/50">
                        {live ? <LiveDot tone="bad" className="mt-[0.45rem]" /> : <StatusMark status="operational" className="mt-[0.4rem]" />}
                        <span className="min-w-0 flex-1">
                          <EndpointName name={incident.endpoint_name} className="block break-words" />
                          <span className="mt-0.5 block text-xs text-faint">
                            {incident.project_name},{" "}
                            {live
                              ? `down for ${duration(incident.duration_seconds)} so far`
                              : `down for ${duration(incident.duration_seconds)}, ${ago(incident.resolved_at)}`}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {d.recent_events.length > 0 && (
            <Card title="Recent changes" flush>
              <ol className="relative px-5 py-2">
                {d.recent_events.slice(0, 6).map((event) => (
                  <li key={`${event.monitor_id}-${event.changed_at}`} className="relative border-l border-line-soft py-2.5 pl-5 text-sm">
                    <StatusMark status={event.to_status} className="absolute top-[1.05rem] -left-[5.5px] ring-4 ring-panel" />
                    <Link href={`/monitors/${event.monitor_id}`} className="block hover:text-ice">
                      <EndpointName name={event.endpoint_name} className="break-words" />
                    </Link>
                    <span className="mt-0.5 flex items-center justify-between gap-3 text-xs">
                      <span className={statusTextColor[event.to_status]}>{STATUS_TEXT[event.to_status]}</span>
                      <span className="text-faint">{ago(event.changed_at)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>
      <KpiDialog kpi={kpi} onClose={() => setKpi(null)} dashboard={d} />
    </>
  );
}
