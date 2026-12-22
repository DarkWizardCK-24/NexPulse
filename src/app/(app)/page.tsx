"use client";

import Link from "next/link";
import { beatsFromSeries, PulseStrip } from "@/components/pulse";
import { useDashboard } from "@/components/shell";
import { cx, Empty, EndpointName, Figure, LinkButton, Loading, Notice, StatusLabel, StatusMark, statusTextColor } from "@/components/ui";
import { errorText } from "@/lib/api";
import { ago, duration, ms, pct, plural, STATUS_TEXT } from "@/lib/format";
import type { Dashboard } from "@/lib/types";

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

  return (
    <>
      <h1 className={cx("max-w-[22ch] text-[2.5rem] leading-[1.1] font-semibold tracking-[-0.025em] text-balance md:text-[3.25rem]", tone)}>
        {text}
      </h1>
      {!d.system.worker_running && (
        <Notice tone="warn" className="mt-5">
          Background checks aren&apos;t running, so these results are getting older.{" "}
          <Link href="/system" className="underline underline-offset-4">
            See NexPulse health
          </Link>
        </Notice>
      )}

      <div className="mt-10">
        <PulseStrip
          beats={beats}
          height={140}
          label="Health of all monitored endpoints over the last 24 hours"
          summary="Last 24 hours, one bar per hour. Taller bars are slower; colour shows how many checks passed."
        />
        <div className="mt-2 flex justify-between text-xs text-faint">
          <span>24 hours ago</span>
          <span>Now</span>
        </div>
      </div>

      <dl className="mt-10 grid grid-cols-2 gap-6 border-y border-line py-6 md:grid-cols-4">
        <Figure label="Uptime, 24 hours" value={pct(d.uptime_24h)} />
        <Figure label="Average response" value={ms(d.avg_response_ms_24h)} />
        <Figure
          label="Open incidents"
          value={d.incidents.open}
          tone={d.incidents.open > 0 ? "text-bad" : undefined}
        />
        <Figure label="Monitored" value={`${d.totals.monitored} of ${d.totals.endpoints}`} sub="endpoints" />
      </dl>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg font-semibold">Projects</h2>
            <Link href="/projects" className="text-sm text-muted hover:text-text">
              All projects
            </Link>
          </div>
          <ul>
            {d.projects.map((p) => (
              <li key={p.id} className="border-t border-line">
                <Link href={`/projects/${p.id}`} className="flex items-center gap-4 py-3 hover:bg-panel/60">
                  <StatusMark status={p.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{p.name}</span>
                    <span className="block text-xs text-faint capitalize">{p.environment}</span>
                  </span>
                  <span className={cx("text-sm", statusTextColor[p.status])}>
                    {p.status === "down" ? `${p.down} down` : p.status === "degraded" ? `${p.degraded} with problems` : STATUS_TEXT[p.status]}
                  </span>
                  <span className="w-20 text-right text-sm text-muted">{p.monitored > 0 ? pct(p.uptime_24h) : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="min-w-0">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg font-semibold">{active.length ? "Happening now" : "Recent incidents"}</h2>
            <Link href="/incidents" className="text-sm text-muted hover:text-text">
              All incidents
            </Link>
          </div>
          {d.incidents.recent.length === 0 ? (
            <p className="border-t border-line py-3 text-sm text-muted">No outages recorded. When an endpoint goes down, it shows up here.</p>
          ) : (
            <ul>
              {d.incidents.recent.map((incident) => (
                <li key={incident.id} className="border-t border-line">
                  <Link href={`/incidents/${incident.id}`} className="block py-3 hover:bg-panel/60">
                    <span className="flex items-start gap-2">
                      <StatusMark status={incident.status === "resolved" ? "operational" : "down"} className="mt-[0.45rem]" />
                      <EndpointName name={incident.endpoint_name} className="min-w-0 break-words" />
                    </span>
                    <span className="mt-0.5 block text-xs text-faint">
                      {incident.project_name},{" "}
                      {incident.status === "resolved"
                        ? `down for ${duration(incident.duration_seconds)}, ${ago(incident.resolved_at)}`
                        : `down for ${duration(incident.duration_seconds)} so far`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {d.recent_events.length > 0 && (
            <>
              <h2 className="mt-10 mb-3 text-lg font-semibold">Recent changes</h2>
              <ul>
                {d.recent_events.slice(0, 6).map((event) => (
                  <li key={`${event.monitor_id}-${event.changed_at}`} className="border-t border-line py-2.5 text-sm">
                    <Link href={`/monitors/${event.monitor_id}`} className="block hover:text-ice">
                      <EndpointName name={event.endpoint_name} className="break-words" />
                    </Link>
                    <span className="mt-0.5 flex items-center justify-between gap-3 text-xs text-faint">
                      <StatusLabel status={event.to_status} className="text-muted" />
                      <span>{ago(event.changed_at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}
