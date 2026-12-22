"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useDashboard } from "@/components/shell";
import { Button, Card, Code, cx, Empty, Field, Input, Loading, Meter, Notice, PageHeader, Panel, row, Select, StatusPill, td, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { pct } from "@/lib/format";
import { ENVIRONMENTS, PROJECT_TYPES } from "@/lib/options";
import type { Environment, Project, ProjectCreate, ProjectType } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export default function ProjectsPage() {
  const dashboard = useDashboard();
  const { can } = useWorkspace();
  const params = useSearchParams();
  const [adding, setAdding] = useState(params.get("new") === "1");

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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </Card>
      )}
    </>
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
