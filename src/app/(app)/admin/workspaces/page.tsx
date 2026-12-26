"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminOnly, adminError, OpenIn, WorkspaceActions } from "@/components/admin";
import { Card, cx, Empty, Icon, Loading, Notice, PageHeader, Pager, tdFlush, thFlush } from "@/components/ui";
import { api } from "@/lib/api";
import { plural } from "@/lib/format";
import type { AdminWorkspace, Page } from "@/lib/types";

const PAGE_SIZE = 25;

export default function AdminWorkspacesPage() {
  return (
    <AdminOnly>
      <Workspaces />
    </AdminOnly>
  );
}

function Workspaces() {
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

  const workspaces = useQuery({
    queryKey: ["admin", "workspaces", q, page],
    queryFn: () => api<Page<AdminWorkspace>>("/api/admin/workspaces", { query: { q: q || undefined, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  return (
    <>
      <PageHeader title="All workspaces" description="Every workspace on NexPulse, newest first. Open one to edit or delete its projects, endpoints, monitors, incidents and settings." />
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3">
          <div className="relative w-full max-w-xs">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              aria-label="Search by name or owner's email"
              placeholder="Search by name or owner's email"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-8 w-full rounded-md bg-deep pr-3 pl-8 text-sm ring-1 ring-inset ring-line placeholder:text-faint focus:ring-2 focus:ring-ice focus:outline-none"
            />
          </div>
          {workspaces.data && <span className="ml-auto text-xs text-faint">{plural(workspaces.data.total, "workspace")}</span>}
        </div>
        {workspaces.isPending ? (
          <Loading />
        ) : workspaces.isError ? (
          <div className="p-5">
            <Notice tone="error">{adminError(workspaces.error)}</Notice>
          </div>
        ) : workspaces.data.total === 0 ? (
          <div className="p-5">
            <Empty title={q ? "No workspaces match" : "No workspaces yet"} />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-sm">
                <thead>
                  <tr>
                    <th className={thFlush}>Workspace</th>
                    <th className={thFlush}>Owner</th>
                    <th className={cx(thFlush, "text-right")}>Members</th>
                    <th className={cx(thFlush, "text-right")}>Projects</th>
                    <th className={cx(thFlush, "text-right")}>Open incidents</th>
                    <th className={thFlush}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.data.items.map((w) => (
                    <tr key={w.id} className="border-t border-line-soft">
                      <td className={tdFlush}>
                        <OpenIn workspaceId={w.id} href="/projects">
                          {w.name}
                        </OpenIn>
                        <span className="ml-2 text-xs text-faint capitalize">{w.kind}</span>
                      </td>
                      <td className={tdFlush}>
                        {w.owner_id ? (
                          <Link href={`/admin/users/${w.owner_id}`} className="hover:text-ice">
                            {w.owner_email ?? "Unknown"}
                          </Link>
                        ) : (
                          <span className="text-faint">Unknown</span>
                        )}
                      </td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>{w.members}</td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>{w.projects}</td>
                      <td className={cx(tdFlush, "text-right tabular-nums", w.open_incidents > 0 && "text-bad")}>{w.open_incidents}</td>
                      <td className={cx(tdFlush, "text-right")}>
                        <WorkspaceActions workspace={w} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {workspaces.data.total > PAGE_SIZE && (
              <div className="border-t border-line-soft px-5 py-3">
                <Pager page={page} pageSize={PAGE_SIZE} total={workspaces.data.total} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
