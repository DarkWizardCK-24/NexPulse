"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Card, cx, Empty, EndpointName, LiveDot, Loading, Notice, PageHeader, Pager, Segmented, StatusMark, tdFlush, thFlush } from "@/components/ui";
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
      <Segmented
        className="mb-4"
        label="Which incidents"
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setPage(1);
        }}
        options={[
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-sm">
                <thead>
                  <tr>
                    <th className={thFlush}>State</th>
                    <th className={thFlush}>Endpoint</th>
                    <th className={thFlush}>Project</th>
                    <th className={cx(thFlush, "text-right")}>Duration</th>
                    <th className={cx(thFlush, "text-right")}>Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {incidents.data.items.map((incident) => {
                    const live = incident.status !== "resolved";
                    return (
                      <tr key={incident.id} className={cx("transition-colors hover:bg-raised/40", live && "bg-bad/[0.04]")}>
                        <td className={cx(tdFlush, "relative w-40")}>
                          {live && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-bad" />}
                          <span
                            className={cx(
                              "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset",
                              incident.status === "open"
                                ? "bg-bad/14 text-bad ring-bad/30"
                                : incident.status === "acknowledged"
                                  ? "bg-warn/12 text-warn ring-warn/25"
                                  : "bg-raised text-muted ring-line",
                            )}
                          >
                            {live ? <LiveDot tone={incident.status === "acknowledged" ? "warn" : "bad"} /> : <StatusMark status="operational" className="size-2" />}
                            {incident.status === "open" ? "Open" : incident.status === "acknowledged" ? "Acknowledged" : "Resolved"}
                          </span>
                        </td>
                        <td className={cx(tdFlush, "max-w-[26rem]")}>
                          <Link href={`/incidents/${incident.id}`} className="hover:text-ice">
                            <EndpointName name={incident.endpoint_name} className="break-words" />
                          </Link>
                          {incident.cause && <span className="mt-0.5 block truncate text-xs text-faint">{incident.cause}</span>}
                        </td>
                        <td className={tdFlush}>
                          <span className="block">{incident.project_name}</span>
                          <span className="block text-xs text-faint capitalize">{incident.environment}</span>
                        </td>
                        <td className={cx(tdFlush, "text-right whitespace-nowrap tabular-nums", live ? "text-bad" : "text-muted")}>
                          {duration(incident.duration_seconds)}
                          {live && <span className="block text-xs text-faint">and counting</span>}
                        </td>
                        <td className={cx(tdFlush, "text-right whitespace-nowrap text-muted")} title={dateTime(incident.started_at)}>
                          {ago(incident.started_at)}
                          <span className="block text-xs text-faint">{dateTime(incident.started_at)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <Pager page={page} pageSize={25} total={incidents.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
