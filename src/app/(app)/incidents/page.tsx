"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Card, cx, Empty, EndpointName, LiveDot, Loading, Notice, PageHeader, Pager, StatusMark, StatusPill, Tabs } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, dateTime, duration } from "@/lib/format";
import type { Incident, Page } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

type Filter = "active" | "resolved" | "all";

export default function IncidentsPage() {
  const { base } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("active");
  const [page, setPage] = useState(1);
  const incidents = useQuery({
    queryKey: ["incidents", base, filter, page],
    queryFn: () => api<Page<Incident>>(`${base}/incidents`, { query: { status: filter, page, page_size: 25 } }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  return (
    <>
      <PageHeader
        title="Incidents"
        description="An incident opens when a monitored endpoint goes down and closes when it recovers. You get an email for both."
      />
      <Tabs
        label="Which incidents"
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setPage(1);
        }}
        tabs={[
          { id: "active", label: "Open" },
          { id: "resolved", label: "Resolved" },
          { id: "all", label: "All" },
        ]}
      />
      {incidents.isPending ? (
        <Loading />
      ) : incidents.isError ? (
        <Notice tone="error">{errorText(incidents.error)}</Notice>
      ) : incidents.data.total === 0 ? (
        <Empty title={filter === "active" ? "Nothing is down" : "No incidents yet"}>
          {filter === "active" ? "Every monitored endpoint is answering." : "Outages will be listed here with how long they lasted."}
        </Empty>
      ) : (
        <>
          <Card flush>
          <ul className="divide-y divide-line-soft">
            {incidents.data.items.map((incident) => (
              <li key={incident.id} className="relative">
                {incident.status !== "resolved" && <span aria-hidden className="absolute top-0 bottom-0 left-0 w-0.5 bg-bad" />}
                <Link href={`/incidents/${incident.id}`} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3.5 transition-colors hover:bg-raised/50">
                  {incident.status === "resolved" ? <StatusMark status="operational" /> : <LiveDot tone={incident.status === "acknowledged" ? "warn" : "bad"} />}
                  <span className="min-w-0 flex-1 basis-72">
                    <EndpointName name={incident.endpoint_name} />
                    <span className="block text-xs text-faint">
                      {incident.project_name} ({incident.environment})
                      {incident.cause && `: ${incident.cause}`}
                    </span>
                  </span>
                  <span className={cx("text-sm", incident.status === "resolved" ? "text-muted" : "text-bad")}>
                    {incident.status === "resolved"
                      ? `Down for ${duration(incident.duration_seconds)}`
                      : `Down ${duration(incident.duration_seconds)} so far`}
                    {incident.status === "acknowledged" && <StatusPill status="degraded" className="ml-2">Acknowledged</StatusPill>}
                  </span>
                  <span className="w-36 text-right text-sm text-faint" title={dateTime(incident.started_at)}>
                    {ago(incident.started_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          </Card>
          <Pager page={page} pageSize={25} total={incidents.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
