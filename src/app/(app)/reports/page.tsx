"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { BarList, Donut } from "@/components/charts";
import { byProject, endpointBars, outcomeSlices, type Range, statusSlices, uptimeBar, uptimeText, useReport } from "@/components/reports";
import { Button, Card, cx, Empty, EndpointName, Input, Loading, Method, Notice, PageHeader, Segmented, StatusLabel, tdFlush, thFlush } from "@/components/ui";
import { errorText } from "@/lib/api";
import { ago, ms, pct } from "@/lib/format";
import type { Report, ReportRow } from "@/lib/types";

type SortKey = "uptime" | "avg" | "max" | "checks" | "down" | "name" | "project";

const RANGE_TEXT: Record<Range, string> = { "24h": "last 24 hours", "7d": "last 7 days", "30d": "last 30 days" };

const SORTS: Record<SortKey, (a: ReportRow, b: ReportRow) => number> = {
  uptime: (a, b) => (a.uptime ?? 101) - (b.uptime ?? 101),
  avg: (a, b) => (b.avg_ms ?? -1) - (a.avg_ms ?? -1),
  max: (a, b) => (b.max_ms ?? -1) - (a.max_ms ?? -1),
  checks: (a, b) => b.checks - a.checks,
  down: (a, b) => b.down - a.down,
  name: (a, b) => a.endpoint_name.localeCompare(b.endpoint_name),
  project: (a, b) => a.project_name.localeCompare(b.project_name) || a.endpoint_name.localeCompare(b.endpoint_name),
};

function csv(rows: ReportRow[], range: Range) {
  const head = ["Project", "Environment", "Method", "Endpoint", "URL", "Status", "Checks", "Passed", "Slow", "Failed", "Uptime %", "Avg ms", "Max ms", "Last checked"];
  const cell = (v: unknown) => {
    const text = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = rows.map((r) =>
    [r.project_name, r.environment, r.method, r.endpoint_name, r.url, r.paused ? "paused" : r.status, r.checks, r.up, r.slow, r.down, r.uptime, r.avg_ms, r.max_ms, r.last_checked_at]
      .map(cell)
      .join(","),
  );
  const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `nexpulse-report-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ReportsPage() {
  const params = useSearchParams();
  const initialSort = (params.get("sort") as SortKey) in SORTS ? (params.get("sort") as SortKey) : "uptime";
  const [range, setRange] = useState<Range>("24h");
  const [sort, setSort] = useState<SortKey>(initialSort);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const report = useReport(range);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = report.data?.monitors ?? [];
    const filtered = term
      ? all.filter((r) => `${r.method} ${r.endpoint_name} ${r.url} ${r.project_name}`.toLowerCase().includes(term))
      : all;
    return [...filtered].sort(SORTS[sort]);
  }, [report.data, search, sort]);

  const header = (key: SortKey, label: string, right = true) => (
    <th className={cx(thFlush, right && "text-right")} aria-sort={sort === key ? "descending" : "none"}>
      <button type="button" onClick={() => setSort(key)} className={cx("uppercase hover:text-text", sort === key && "text-ice")}>
        {label}
        {sort === key && " ↓"}
      </button>
    </th>
  );

  return (
    <>
      <PageHeader
        title="Reports"
        description="Uptime and response time of every monitored endpoint, from real check results."
        actions={
          report.data && report.data.monitors.length > 0 ? <Button onClick={() => csv(rows, range)}>Download CSV</Button> : undefined
        }
      />
      <Segmented
        className="mb-5"
        label="Time range"
        value={range}
        onChange={setRange}
        options={[
          { id: "24h", label: "24 hours" },
          { id: "7d", label: "7 days" },
          { id: "30d", label: "30 days" },
        ]}
      />

      {report.isPending ? (
        <Loading />
      ) : report.isError ? (
        <Notice tone="error">{errorText(report.error)}</Notice>
      ) : report.data.monitors.length === 0 ? (
        <Empty title="Nothing to report yet">Turn on monitoring for some endpoints; their results show up here.</Empty>
      ) : (
        <ReportBody data={report.data} rows={rows} range={range} header={header} search={search} onSearch={setSearch} />
      )}
    </>
  );

}

function ReportBody({
  data,
  rows: shown,
  range: r,
  header: th,
  search: q,
  onSearch,
}: {
  data: Report;
  rows: ReportRow[];
  range: Range;
  header: (key: SortKey, label: string, right?: boolean) => React.ReactNode;
  search: string;
  onSearch: (value: string) => void;
}) {
  const t = data.totals;
  const all = data.monitors;
  const counts = {
    operational: all.filter((m) => !m.paused && m.status === "operational").length,
    degraded: all.filter((m) => !m.paused && m.status === "degraded").length,
    failed: all.filter((m) => !m.paused && m.status === "down").length,
    unknown: all.filter((m) => !m.paused && m.status === "unknown").length,
    paused: all.filter((m) => m.paused).length,
  };
  const projects = byProject(all);

  return (
    <>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {[
          { label: "Uptime", value: pct(t.uptime), tone: uptimeText(t.uptime), sub: `${t.up + t.slow} of ${t.checks} checks answered` },
          { label: "Avg response", value: ms(t.avg_ms), sub: "answered checks" },
          { label: "Slowest check", value: ms(t.max_ms), sub: RANGE_TEXT[r] },
          { label: "Failed checks", value: t.down, tone: t.down ? "text-bad" : undefined, sub: `${t.slow} slow` },
          { label: "Endpoints", value: t.monitors, sub: `${projects.length} project${projects.length === 1 ? "" : "s"}` },
        ].map((f) => (
          <div key={f.label} className="rounded-xl bg-panel p-4 ring-1 ring-line shadow-surface">
            <dt className="text-xs font-medium tracking-wide text-muted uppercase">{f.label}</dt>
            <dd className={cx("mt-2 text-2xl leading-none font-semibold tracking-tight tabular-nums", f.tone)}>{f.value}</dd>
            <dd className="mt-1.5 text-xs text-faint">{f.sub}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Check outcomes" description={`Every check, ${RANGE_TEXT[r]}`}>
          <Donut slices={outcomeSlices(t)} label={`Check outcomes, ${RANGE_TEXT[r]}`} centerLabel="checks" />
        </Card>
        <Card title="Monitor status" description="Current state of each endpoint">
          <Donut slices={statusSlices(counts)} label="Monitors by current state" centerLabel="monitors" />
        </Card>
        <Card title="Uptime by project" description="Lowest first" className="lg:col-span-2 xl:col-span-1">
          <BarList
            label="Uptime by project"
            max={100}
            bars={[...projects]
              .sort((a, b) => (a.uptime ?? 101) - (b.uptime ?? 101))
              .map((p) => ({
                key: p.id,
                href: `/projects/${p.id}`,
                label: p.name,
                sub: `${p.environment} · ${p.monitors} endpoints · ${ms(p.avgMs)} avg`,
                value: p.uptime,
                display: pct(p.uptime),
                tone: uptimeBar(p.uptime),
              }))}
          />
        </Card>
        <Card title="Lowest uptime" description="Endpoints that failed most">
          <BarList bars={endpointBars(all, "uptime", 8)} max={100} label="Endpoints with the lowest uptime" />
        </Card>
        <Card title="Slowest on average" description="Mean response time of answered checks" className="xl:col-span-2">
          <BarList bars={endpointBars(all, "avg", 8)} label="Slowest endpoints on average" />
        </Card>
      </div>

      <Card
        className="mt-5"
        flush
        title="Every endpoint"
        description={`${shown.length} of ${all.length} · click a column to sort`}
        actions={<Input aria-label="Filter endpoints" placeholder="Filter by name, URL or project" value={q} onChange={(e) => onSearch(e.target.value)} className="w-64" />}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-sm">
            <thead>
              <tr>
                {th("name", "Endpoint", false)}
                {th("project", "Project", false)}
                <th className={thFlush}>Status</th>
                {th("uptime", "Uptime")}
                {th("avg", "Avg")}
                {th("max", "Max")}
                {th("checks", "Checks")}
                {th("down", "Failed")}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {shown.map((m) => (
                <tr key={m.monitor_id} className="transition-colors hover:bg-raised/40">
                  <td className={cx(tdFlush, "max-w-[24rem]")}>
                    <Link href={`/monitors/${m.monitor_id}`} className="flex items-center gap-2 hover:text-ice">
                      <Method method={m.method} />
                      <EndpointName name={m.endpoint_name.replace(/^[A-Z]+ (?=\/)/, "")} className="truncate" />
                    </Link>
                    <span className="mt-0.5 block truncate text-xs text-faint">{m.url}</span>
                  </td>
                  <td className={tdFlush}>
                    <span className="block">{m.project_name}</span>
                    <span className="block text-xs text-faint capitalize">{m.environment}</span>
                  </td>
                  <td className={tdFlush}>
                    <StatusLabel status={m.status} paused={m.paused} />
                    {m.last_checked_at && <span className="block text-xs text-faint">{ago(m.last_checked_at)}</span>}
                  </td>
                  <td className={cx(tdFlush, "w-32 text-right tabular-nums", uptimeText(m.uptime))}>
                    {pct(m.uptime)}
                    <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-line-soft">
                      <span className={cx("block h-full", uptimeBar(m.uptime))} style={{ width: `${m.uptime ?? 0}%` }} />
                    </span>
                  </td>
                  <td className={cx(tdFlush, "text-right tabular-nums")}>{ms(m.avg_ms)}</td>
                  <td className={cx(tdFlush, "text-right tabular-nums text-muted")}>{ms(m.max_ms)}</td>
                  <td className={cx(tdFlush, "text-right tabular-nums text-muted")}>{m.checks}</td>
                  <td className={cx(tdFlush, "text-right tabular-nums", m.down ? "text-bad" : "text-muted")}>{m.down}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
