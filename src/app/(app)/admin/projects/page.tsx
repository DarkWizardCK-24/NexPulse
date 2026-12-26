"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminOnly, adminError, OpenIn, ProjectActions, ProjectState } from "@/components/admin";
import { Card, Code, cx, Empty, Icon, Loading, Notice, PageHeader, Pager, tdFlush, thFlush } from "@/components/ui";
import { api } from "@/lib/api";
import { ago, pct, plural } from "@/lib/format";
import type { AdminProject, Page } from "@/lib/types";

const PAGE_SIZE = 25;

export default function AdminProjectsPage() {
  return (
    <AdminOnly>
      <Projects />
    </AdminOnly>
  );
}

function Projects() {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(text.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  const projects = useQuery({
    queryKey: ["admin", "projects", q, page],
    queryFn: () => api<Page<AdminProject>>("/api/admin/projects", { query: { q: q || undefined, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  return (
    <>
      <PageHeader title="All projects" description="Every project on NexPulse, newest first, with its owner and current health. Edit or delete any of them." />
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3">
          <div className="relative w-full max-w-xs">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              aria-label="Search by name or address"
              placeholder="Search by name or address"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-8 w-full rounded-md bg-deep pr-3 pl-8 text-sm ring-1 ring-inset ring-line placeholder:text-faint focus:ring-2 focus:ring-ice focus:outline-none"
            />
          </div>
          {projects.data && <span className="ml-auto text-xs text-faint">{plural(projects.data.total, "project")}</span>}
        </div>
        {projects.isPending ? (
          <Loading />
        ) : projects.isError ? (
          <div className="p-5">
            <Notice tone="error">{adminError(projects.error)}</Notice>
          </div>
        ) : projects.data.total === 0 ? (
          <div className="p-5">
            <Empty title={q ? "No projects match" : "No projects yet"} />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[60rem] text-sm">
                <thead>
                  <tr>
                    <th className={thFlush}>Project</th>
                    <th className={thFlush}>Owner</th>
                    <th className={thFlush}>Health</th>
                    <th className={cx(thFlush, "text-right")}>Endpoints</th>
                    <th className={cx(thFlush, "text-right")}>Uptime 24h</th>
                    <th className={thFlush}>Created</th>
                    <th className={cx(thFlush, "text-right")}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {projects.data.items.map((p) => (
                    <tr key={p.id} className="border-t border-line-soft">
                      <td className={tdFlush}>
                        <OpenIn workspaceId={p.workspace_id} href={`/projects/${p.id}`}>
                            {p.name}
                          </OpenIn>
                        <span className="ml-2 text-xs text-faint capitalize">{p.environment}</span>
                        <Code className="mt-0.5 block max-w-[22rem] truncate text-xs text-faint">{p.base_url}</Code>
                      </td>
                      <td className={tdFlush}>
                        {p.owner_id ? (
                          <Link href={`/admin/users/${p.owner_id}`} className="hover:text-ice">
                            {p.owner_email ?? "Unknown"}
                          </Link>
                        ) : (
                          <span className="text-faint">Unknown</span>
                        )}
                        <span className="block text-xs text-faint">{p.workspace_name}</span>
                      </td>
                      <td className={tdFlush}>
                        <ProjectState project={p} />
                      </td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>
                        {p.endpoints}
                        <span className="block text-xs text-faint">{p.monitored} monitored</span>
                      </td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>{pct(p.uptime_24h)}</td>
                      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>{ago(p.created_at)}</td>
                      <td className={cx(tdFlush, "text-right")}>
                        <ProjectActions project={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {projects.data.total > PAGE_SIZE && (
              <div className="border-t border-line-soft px-5 py-3">
                <Pager page={page} pageSize={PAGE_SIZE} total={projects.data.total} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
