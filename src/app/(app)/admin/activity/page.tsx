"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ACTION_GROUPS, ActivityList, AdminOnly, adminError } from "@/components/admin";
import { Card, Loading, Notice, PageHeader, Pager, Segmented } from "@/components/ui";
import { api } from "@/lib/api";
import { plural } from "@/lib/format";
import type { Activity, Page } from "@/lib/types";

const PAGE_SIZE = 50;
type Group = (typeof ACTION_GROUPS)[number]["id"];

export default function AdminActivityPage() {
  return (
    <AdminOnly>
      <Log />
    </AdminOnly>
  );
}

function Log() {
  const [group, setGroup] = useState<Group>("all");
  const [page, setPage] = useState(1);
  const log = useQuery({
    queryKey: ["admin", "activity", group, page],
    queryFn: () =>
      api<Page<Activity>>("/api/admin/activity", { query: { action: group === "all" ? undefined : group, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  return (
    <>
      <PageHeader
        title="Activity log"
        description="Who did what: sign-ups, projects, imports, email setup and admin actions. Newest first."
      />
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3">
          <Segmented
            label="Show"
            value={group}
            onChange={(v) => {
              setGroup(v);
              setPage(1);
            }}
            options={ACTION_GROUPS.map((g) => ({ id: g.id, label: g.label }))}
          />
          {log.data && <span className="ml-auto text-xs text-faint">{plural(log.data.total, "entry", "entries")}</span>}
        </div>
        {log.isPending ? (
          <Loading />
        ) : log.isError ? (
          <div className="p-5">
            <Notice tone="error">{adminError(log.error)}</Notice>
          </div>
        ) : (
          <>
            <ActivityList items={log.data.items} />
            {log.data.total > PAGE_SIZE && (
              <div className="border-t border-line-soft px-5 py-3">
                <Pager page={page} pageSize={PAGE_SIZE} total={log.data.total} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
