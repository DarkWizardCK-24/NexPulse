"use client";

import Link from "next/link";
import { beatsFromSeries, PulseStrip } from "@/components/pulse";
import { useDashboard } from "@/components/shell";
import { Card, CardLink, cx, Empty, EndpointName, Figure, LinkButton, LiveDot, Loading, Meter, Notice, StatusMark, StatusPill, statusTextColor } from "@/components/ui";
import { errorText } from "@/lib/api";
import { ago, duration, ms, pct, plural, STATUS_TEXT } from "@/lib/format";
import type { Dashboard, Status } from "@/lib/types";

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
  const dashboard = useDashboard();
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

  return (
    <>
      <section className="overflow-hidden rounded-2xl bg-panel ring-1 ring-line shadow-[inset_0_1px_0_rgba(255,255,255,0.03),0_20px_50px_-30px_rgba(0,0,0,0.8)]">
        <div className="relative p-6 md:p-8">
          <div
            aria-hidden
            className={cx(
              "pointer-events-none absolute -top-24 -left-16 h-56 w-[32rem] rounded-full opacity-[0.13] blur-3xl",
              overall === "down" ? "bg-bad" : overall === "degraded" ? "bg-warn" : "bg-ok",
            )}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <StatusPill status={overall}>{overall === "operational" ? "All working" : undefined}</StatusPill>
              <h1 className={cx("mt-4 max-w-[24ch] text-[2.1rem] leading-[1.1] font-semibold tracking-[-0.025em] text-balance md:text-[2.75rem]", tone)}>
                {text}
              </h1>
              <p className="mt-2 text-sm text-muted">
                {plural(d.totals.monitored, "monitored endpoint")} across {plural(d.totals.projects, "project")}
                {d.totals.paused > 0 && `, ${d.totals.paused} paused`}
              </p>
            </div>
          </div>
          {!d.system.worker_running && (
            <Notice tone="warn" className="relative mt-5">
              Background checks aren&apos;t running, so these results are getting older.{" "}
              <Link href="/system" className="underline underline-offset-4">
                See NexPulse health
              </Link>
            </Notice>
          )}

          <div className="relative mt-8">
            <PulseStrip
              beats={beats}
              height={160}
              label="Health of all monitored endpoints over the last 24 hours"
              summary="Last 24 hours, one bar per hour. Taller bars are slower; colour shows how many checks passed."
            />
            <div className="mt-2 flex justify-between text-xs text-faint">
              <span>24 hours ago</span>
              <span>Now</span>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-2 border-t border-line-soft bg-deep/50 md:grid-cols-4 [&>div]:border-line-soft [&>div]:px-6 [&>div]:py-5 [&>div:nth-child(odd)]:border-r md:[&>div]:border-r md:[&>div:last-child]:border-r-0 [&>div:nth-child(-n+2)]:border-b md:[&>div:nth-child(-n+2)]:border-b-0">
          <Figure label="Uptime, 24 hours" value={pct(d.uptime_24h)} extra={<Meter value={d.uptime_24h} className="mt-3" />} />
          <Figure label="Average response" value={ms(d.avg_response_ms_24h)} sub="per check, last 24 hours" />
          <Figure
            label="Open incidents"
            value={d.incidents.open}
            tone={d.incidents.open > 0 ? "text-bad" : "text-ok"}
            sub={d.incidents.open > 0 ? "needs attention" : "nothing open"}
          />
          <Figure label="Monitored" value={`${d.totals.monitored} of ${d.totals.endpoints}`} sub="endpoints" />
        </dl>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Projects" actions={<CardLink href="/projects">All projects</CardLink>} flush>
          <ul className="divide-y divide-line-soft">
            {d.projects.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-raised/50 sm:grid-cols-[1fr_auto_7rem]">
                  <span className="flex min-w-0 items-center gap-3">
                    <StatusMark status={p.status} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-faint capitalize">
                        {p.environment}, {p.monitored} of {plural(p.endpoints, "endpoint")} watched
                      </span>
                    </span>
                  </span>
                  <StatusPill status={p.status}>
                    {p.status === "down" ? `${p.down} down` : p.status === "degraded" ? `${p.degraded} with problems` : undefined}
                  </StatusPill>
                  <span className="col-span-2 sm:col-span-1">
                    {p.monitored > 0 ? (
                      <>
                        <span className="block text-right text-xs text-muted">{pct(p.uptime_24h)}</span>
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

        <div className="grid content-start gap-6">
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
    </>
  );
}
