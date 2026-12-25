"use client";

import { useState } from "react";
import { BarList, Donut } from "@/components/charts";
import { endpointBars, outcomeSlices, type Range, statusSlices, uptimeText, useReport } from "@/components/reports";
import { useDashboard } from "@/components/shell";
import { Card, Code, cx, Icon, LinkButton, Meter, Segmented, Stat, StatusPill } from "@/components/ui";
import { ms, pct } from "@/lib/format";
import { PROJECT_TYPES } from "@/lib/options";
import type { Project, ReportRow } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const RANGE_TEXT: Record<Range, string> = { "24h": "24 h", "7d": "7 days", "30d": "30 days" };
const ACCENT = { down: "bg-bad", degraded: "bg-warn", operational: "bg-ok", unknown: "bg-idle", not_monitored: "bg-line-strong" } as const;

/** The project's name, state and address, with the actions that matter most. */
export function ProjectHero({ project: p }: { project: Project }) {
  const { can } = useWorkspace();
  const dashboard = useDashboard();
  const health = dashboard.data?.projects.find((x) => x.id === p.id);
  const status = health?.status ?? "not_monitored";
  const [copied, setCopied] = useState(false);
  const type = PROJECT_TYPES.find((t) => t.id === p.project_type)?.label;

  return (
    <header className="relative mb-6 overflow-hidden rounded-xl bg-panel p-5 ring-1 ring-line shadow-surface sm:p-6">
      <span aria-hidden className={cx("absolute inset-x-0 top-0 h-0.5", ACCENT[status])} />
      <div className="flex flex-wrap items-start gap-4">
        {p.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.logo_url} alt="" className="size-12 shrink-0 rounded-xl bg-raised object-contain ring-1 ring-line" />
        ) : (
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-raised text-lg font-semibold text-ice ring-1 ring-line">
            {p.name.trim().charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="truncate text-2xl leading-tight font-semibold tracking-[-0.02em]">{p.name}</h1>
            <StatusPill status={status}>
              {status === "down" && health ? `${health.down} down` : status === "degraded" && health ? `${health.degraded} degraded` : undefined}
            </StatusPill>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md bg-raised px-2 py-1 font-medium capitalize ring-1 ring-inset ring-line">{p.environment}</span>
            {type && <span className="rounded-md bg-raised px-2 py-1 text-muted ring-1 ring-inset ring-line">{type}</span>}
            <button
              type="button"
              title="Copy base URL"
              onClick={() => {
                void navigator.clipboard?.writeText(p.base_url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
              className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md bg-deep px-2 py-1 ring-1 ring-inset ring-line transition-colors hover:ring-line-strong"
            >
              <Code className="truncate text-xs">{p.base_url}</Code>
              <span className={cx("shrink-0", copied ? "text-ok" : "text-faint")}>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          {p.description && <p className="mt-3 max-w-[70ch] text-sm text-muted">{p.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/reports?q=${encodeURIComponent(p.name)}`}>
            <Icon name="report" className="size-4" />
            Report
          </LinkButton>
          {can("developer") && (
            <LinkButton href={`/projects/${p.id}?tab=import`} variant="primary">
              <Icon name="plus" className="size-4" />
              Import endpoints
            </LinkButton>
          )}
        </div>
      </div>
    </header>
  );
}

function totals(rows: ReportRow[]) {
  const t = { checks: 0, up: 0, slow: 0, down: 0, max: null as number | null, okMs: 0 };
  for (const r of rows) {
    t.checks += r.checks;
    t.up += r.up;
    t.slow += r.slow;
    t.down += r.down;
    t.okMs += (r.avg_ms ?? 0) * (r.up + r.slow);
    if (r.max_ms !== null) t.max = Math.max(t.max ?? 0, r.max_ms);
  }
  const ok = t.up + t.slow;
  return { ...t, uptime: t.checks ? Math.round((ok * 100000) / t.checks) / 1000 : null, avg: ok ? Math.round(t.okMs / ok) : null };
}

/** KPI tiles and charts for one project, over a chosen range. */
export function ProjectHealthPanel({ project }: { project: Project }) {
  const [range, setRange] = useState<Range>("24h");
  const dashboard = useDashboard();
  const report = useReport(range);
  const health = dashboard.data?.projects.find((x) => x.id === project.id);
  const rows = (report.data?.monitors ?? []).filter((r) => r.project_id === project.id);
  const t = totals(rows);

  if (!health || health.monitored === 0) return null;
  const loading = report.isPending;

  return (
    <section aria-labelledby="project-health" className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="project-health" className="text-lg font-semibold">
          Health &amp; performance
        </h2>
        <Segmented
          label="Time range"
          value={range}
          onChange={setRange}
          options={[
            { id: "24h", label: "24 h" },
            { id: "7d", label: "7 days" },
            { id: "30d", label: "30 days" },
          ]}
        />
      </div>

      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Uptime" icon="activity" value={loading ? "…" : pct(t.uptime)} tone={uptimeText(t.uptime)} sub={`${t.up + t.slow} of ${t.checks} checks answered`}>
          <Meter value={t.uptime} />
        </Stat>
        <Stat label="Avg response" icon="bolt" value={loading ? "…" : ms(t.avg)} sub={`slowest ${ms(t.max)} · ${RANGE_TEXT[range]}`} />
        <Stat
          label="Failed checks"
          icon="alert"
          value={loading ? "…" : t.down}
          tone={t.down ? "text-bad" : undefined}
          sub={`${t.slow} slow · ${t.checks} checks in all`}
        />
        <Stat
          label="Monitored"
          icon="monitors"
          value={
            <>
              {health.monitored}
              <span className="text-base font-normal text-faint"> / {health.endpoints}</span>
            </>
          }
          sub={health.down || health.degraded ? `${health.down} down · ${health.degraded} degraded` : "All monitored endpoints answering"}
        />
      </dl>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Monitor state" description="Right now">
          <Donut
            size={116}
            slices={statusSlices({ operational: health.operational, degraded: health.degraded, failed: health.down, unknown: health.unknown, paused: health.paused })}
            label={`${project.name}: monitors by current state`}
            centerLabel="monitors"
          />
        </Card>
        <Card title="Check outcomes" description={`Every check, last ${RANGE_TEXT[range]}`}>
          <Donut size={116} slices={outcomeSlices(t)} label={`${project.name}: check outcomes`} centerLabel="checks" />
        </Card>
        <Card title="Slowest endpoints" description="Mean response of answered checks" className="md:col-span-2 xl:col-span-1">
          <BarList bars={endpointBars(rows, "avg", 5).map((b) => ({ ...b, sub: undefined }))} label={`${project.name}: slowest endpoints`} empty="No answered checks yet" />
        </Card>
      </div>
    </section>
  );
}

/** Per-endpoint numbers for the endpoint list, keyed by endpoint id. */
export function useEndpointStats(projectId: string) {
  const report = useReport("24h");
  return new Map((report.data?.monitors ?? []).filter((r) => r.project_id === projectId).map((r) => [r.endpoint_id, r]));
}
