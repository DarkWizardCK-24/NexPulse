"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ProjectActions } from "@/components/admin";
import { Donut } from "@/components/charts";
import { MethodChips, useEndpointCounts } from "@/components/project/overview";
import { byProject, type ProjectStats, statusSlices, uptimeBar, uptimeText, useReport } from "@/components/reports";
import { useDashboard } from "@/components/shell";
import { Button, Card, Code, cx, Empty, Field, Input, Loading, Meter, Notice, PageHeader, Panel, row, Segmented, Select, StatusPill, td, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ms, pct } from "@/lib/format";
import { ENVIRONMENTS, PROJECT_TYPES } from "@/lib/options";
import type { Dashboard, Environment, Project, ProjectCreate, ProjectEndpointCounts, ProjectType } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export default function ProjectsPage() {
  const dashboard = useDashboard();
  const { can } = useWorkspace();
  const params = useSearchParams();
  const [adding, setAdding] = useState(params.get("new") === "1");
  const [view, setView] = useState<"grid" | "list">("grid");
  const report = useReport("24h");
  const stats = new Map((report.data ? byProject(report.data.monitors) : []).map((p) => [p.id, p]));
  const counts = useEndpointCounts();

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project is one API at one address. Production and staging of the same API are separate projects."
        actions={
          can("developer") && !adding ? (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Add an API
            </Button>
          ) : undefined
        }
      />
      {adding && <NewProject onCancel={() => setAdding(false)} />}

      {dashboard.isPending ? (
        <Loading />
      ) : dashboard.isError ? (
        <Notice tone="error">{errorText(dashboard.error)}</Notice>
      ) : dashboard.data.projects.length === 0 ? (
        !adding && (
          <Empty
            title="No projects yet"
            action={
              can("developer") && (
                <Button variant="primary" onClick={() => setAdding(true)}>
                  Add an API
                </Button>
              )
            }
          >
            Add the API you want to watch. You&apos;ll import its endpoints next.
          </Empty>
        )
      ) : (
        <>
        <Segmented
          className="mb-4"
          label="View"
          value={view}
          onChange={setView}
          options={[
            { id: "grid", label: "Grid" },
            { id: "list", label: "List" },
          ]}
        />
        {view === "grid" ? (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {dashboard.data.projects.map((p) => (
              <ProjectCard key={p.id} project={p} stats={stats.get(p.id)} counts={counts.get(p.id)} />
            ))}
          </div>
        ) : (
        <Card flush>
        <div className="overflow-x-auto px-5">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr>
                <th className={th}>Project</th>
                <th className={th}>Address</th>
                <th className={th}>Status</th>
                <th className={cx(th, "text-right")}>Monitored</th>
                <th className={cx(th, "text-right")}>Uptime, 24 h</th>
                <th className={th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {dashboard.data.projects.map((p) => (
                <tr key={p.id} className={cx(row, "hover:bg-panel/60")}>
                  <td className={td}>
                    <Link href={`/projects/${p.id}`} className="font-medium hover:text-ice">
                      {p.name}
                    </Link>
                    <span className="block text-xs text-faint capitalize">{p.environment}</span>
                  </td>
                  <td className={cx(td, "max-w-[18rem] text-muted")}>
                    <Code>{p.base_url}</Code>
                  </td>
                  <td className={td}>
                    <StatusPill status={p.status} />
                  </td>
                  <td className={cx(td, "text-right text-muted")}>
                    {p.monitored} of {p.endpoints}
                  </td>
                  <td className={cx(td, "w-32 text-right")}>
                    {p.monitored ? (
                      <>
                        {pct(p.uptime_24h)}
                        <Meter value={p.uptime_24h} className="mt-1.5" />
                      </>
                    ) : (
                      ""
                    )}
                  </td>
                  <td className={cx(td, "text-right")}>
                    <OwnProjectActions project={p} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </Card>
        )}
        </>
      )}
    </>
  );
}

type ProjectHealth = Dashboard["projects"][number];

/** Edit and delete, as far as the person's role in this workspace allows. */
function OwnProjectActions({ project }: { project: ProjectHealth }) {
  const { base, can } = useWorkspace();
  return <ProjectActions project={project} url={`${base}/projects/${project.id}`} canEdit={can("developer")} canDelete={can("admin")} />;
}

/** One project as a card: state, monitor breakdown and the last 24 hours' numbers. */
function ProjectCard({ project: p, stats, counts }: { project: ProjectHealth; stats?: ProjectStats; counts?: ProjectEndpointCounts }) {
  const accent = { down: "bg-bad", degraded: "bg-warn", operational: "bg-ok", unknown: "bg-idle", not_monitored: "bg-line" }[p.status];
  const { can } = useWorkspace();
  return (
    <div className="relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-panel ring-1 ring-line shadow-surface transition-shadow hover:ring-line-strong">
    <Link href={`/projects/${p.id}`} className="group flex min-w-0 flex-1 flex-col p-5">
      <span aria-hidden className={cx("absolute inset-x-0 top-0 h-0.5", accent)} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold group-hover:text-ice">{p.name}</h2>
          <p className="mt-0.5 text-xs text-faint">
            <span className="capitalize">{p.environment}</span> · {p.monitored} of {p.endpoints} endpoints monitored
          </p>
        </div>
        <StatusPill status={p.status}>
          {p.status === "down" ? `${p.down} down` : p.status === "degraded" ? `${p.degraded} degraded` : undefined}
        </StatusPill>
      </div>
      <Code className="mt-3 block truncate text-xs text-muted">{p.base_url}</Code>
      <MethodChips counts={counts} className="mt-3" />

      {p.monitored > 0 ? (
        <>
          <Donut
            className="mt-4"
            size={104}
            slices={statusSlices({ operational: p.operational, degraded: p.degraded, failed: p.down, unknown: p.unknown, paused: p.paused })}
            label={`${p.name}: monitors by state`}
            centerLabel="monitors"
          />
          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line-soft pt-4">
            <div>
              <dt className="text-[11px] text-muted">Uptime · 24 h</dt>
              <dd className={cx("mt-1 font-semibold tabular-nums", uptimeText(p.uptime_24h))}>{pct(p.uptime_24h)}</dd>
              <dd aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-line-soft">
                <span className={cx("block h-full", uptimeBar(p.uptime_24h))} style={{ width: `${p.uptime_24h ?? 0}%` }} />
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted">Avg response</dt>
              <dd className="mt-1 font-semibold tabular-nums">{ms(stats?.avgMs)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted">Failed checks</dt>
              <dd className={cx("mt-1 font-semibold tabular-nums", stats?.failed ? "text-bad" : undefined)}>
                {stats ? stats.failed : "–"}
                {stats && <span className="text-xs font-normal text-faint"> / {stats.checks}</span>}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="mt-4 rounded-lg border border-dashed border-line p-4 text-sm text-muted">
          No endpoints monitored yet. Open the project to import endpoints and pick which to watch.
        </p>
      )}
    </Link>
      {can("developer") && (
        <div className="flex justify-end border-t border-line-soft px-3 py-1.5">
          <OwnProjectActions project={p} />
        </div>
      )}
    </div>
  );
}

function NewProject({ onCancel }: { onCancel: () => void }) {
  const { base } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProjectCreate>({
    name: "",
    base_url: "",
    environment: "production",
    project_type: "api_service",
  });
  const create = useMutation({
    mutationFn: () => api<Project>(`${base}/projects`, { method: "POST", body: form }),
    onSuccess: (project) => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.push(`/projects/${project.id}?tab=import`);
    },
  });

  return (
    <Panel className="mb-10">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
        className="grid gap-5 md:grid-cols-2"
      >
        <h2 className="text-lg font-semibold md:col-span-2">Add an API</h2>
        <Field label="Name">
          {(id) => (
            <Input id={id} required maxLength={100} placeholder="Shop API" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          )}
        </Field>
        <Field label="Base URL" hint="Where the API answers. Endpoint paths are added to this.">
          {(id) => (
            <Input
              id={id}
              required
              code
              type="url"
              placeholder="https://api.example.com"
              value={form.base_url}
              onChange={(e) => setForm({ ...form, base_url: e.target.value })}
            />
          )}
        </Field>
        <Field label="Environment">
          {(id) => (
            <Select id={id} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value as Environment })}>
              {ENVIRONMENTS.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Kind of project">
          {(id) => (
            <Select id={id} value={form.project_type} onChange={(e) => setForm({ ...form, project_type: e.target.value as ProjectType })}>
              {PROJECT_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {create.isError && (
          <Notice tone="error" className="md:col-span-2">
            {errorText(create.error)}
          </Notice>
        )}
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" variant="primary" busy={create.isPending}>
            Add and import endpoints
          </Button>
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}
