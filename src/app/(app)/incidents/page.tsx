"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDelete, RowActions } from "@/components/admin";
import { Button, Card, cx, Empty, EndpointName, LiveDot, Loading, Notice, PageHeader, Pager, Segmented, StatusMark, tdFlush, thFlush } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, dateTime, duration } from "@/lib/format";
import type { BulkDeleteResult, BulkResolveResult, Incident, Page } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

type Filter = "active" | "resolved" | "all";

export default function IncidentsPage() {
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("active");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Incidents about to be deleted, waiting for the confirmation.
  const [deleting, setDeleting] = useState<string[]>([]);
  const incidents = useQuery({
    queryKey: ["incidents", base, filter, page],
    queryFn: () => api<Page<Incident>>(`${base}/incidents`, { query: { status: filter, page, page_size: 25 } }),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });
  const resolve = useMutation({
    mutationFn: (ids: string[]) => api<BulkResolveResult>(`${base}/incidents/resolve`, { method: "POST", body: { incident_ids: ids } }),
    onSuccess: () => {
      setSelected(new Set());
      void queryClient.invalidateQueries({ queryKey: ["incidents"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const selectable = can("developer");
  const deletable = can("admin");
  // Only open or acknowledged incidents can be resolved; admins can also select resolved ones, to delete them.
  const items = incidents.data?.items ?? [];
  const liveIds = items.filter((i) => i.status !== "resolved").map((i) => i.id);
  const selectableIds = deletable ? items.map((i) => i.id) : liveIds;
  const chosen = selectableIds.filter((id) => selected.has(id));
  const chosenLive = liveIds.filter((id) => selected.has(id));
  const allChosen = selectableIds.length > 0 && chosen.length === selectableIds.length;
  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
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
          setSelected(new Set());
        }}
        options={[
          { id: "active", label: "Open" },
          { id: "resolved", label: "Resolved" },
          { id: "all", label: "All" },
        ]}
      />
      {resolve.isSuccess && (
        <Notice tone="ok" className="mb-4">
          Resolved {resolve.data.resolved} incident{resolve.data.resolved === 1 ? "" : "s"}
          {resolve.data.skipped ? ` (${resolve.data.skipped} already closed)` : ""}.
        </Notice>
      )}
      {resolve.isError && (
        <Notice tone="error" className="mb-4">
          {errorText(resolve.error)}
        </Notice>
      )}
      {selectable && chosen.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised/60 px-4 py-2.5 text-sm">
          <span className="font-medium">{chosen.length} selected</span>
          {chosenLive.length > 0 && (
            <Button variant="primary" busy={resolve.isPending} onClick={() => resolve.mutate(chosenLive)}>
              Resolve {chosenLive.length === chosen.length ? "selected" : `${chosenLive.length} open`}
            </Button>
          )}
          {deletable && (
            <Button variant="danger" onClick={() => setDeleting(chosen)}>
              Delete selected
            </Button>
          )}
          <Button onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}
      <ConfirmDelete
        open={deleting.length > 0}
        onClose={() => setDeleting([])}
        what={deleting.length === 1 ? "incident" : `${deleting.length} incidents`}
        name=""
        typeName={false}
        run={() => api<BulkDeleteResult>(`${base}/incidents/delete`, { method: "POST", body: { incident_ids: deleting } })}
        onDeleted={() => {
          setSelected(new Set());
          setPage(1);
        }}
        consequences="Deletes the record of the outage and its timeline. If the endpoint is still down, no new incident opens until it recovers and fails again."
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
                    {selectable && (
                      <th className={cx(thFlush, "w-10")}>
                        <input
                          type="checkbox"
                          aria-label={deletable ? "Select every incident on this page" : "Select every open incident on this page"}
                          className="size-4 accent-ice"
                          disabled={selectableIds.length === 0}
                          checked={allChosen}
                          onChange={(e) => setSelected(e.target.checked ? new Set(selectableIds) : new Set())}
                        />
                      </th>
                    )}
                    <th className={thFlush}>State</th>
                    <th className={thFlush}>Endpoint</th>
                    <th className={thFlush}>Project</th>
                    <th className={cx(thFlush, "text-right")}>Duration</th>
                    <th className={cx(thFlush, "text-right")}>Started</th>
                    {deletable && (
                      <th className={thFlush}>
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {incidents.data.items.map((incident) => {
                    const live = incident.status !== "resolved";
                    return (
                      <tr key={incident.id} className={cx("transition-colors hover:bg-raised/40", live && "bg-bad/[0.04]")}>
                        {selectable && (
                          <td className={cx(tdFlush, "relative w-10")}>
                            {live && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-bad" />}
                            {(live || deletable) && (
                              <input
                                type="checkbox"
                                aria-label={`Select ${incident.endpoint_name}`}
                                className="size-4 accent-ice"
                                checked={selected.has(incident.id)}
                                onChange={(e) => toggle(incident.id, e.target.checked)}
                              />
                            )}
                          </td>
                        )}
                        <td className={cx(tdFlush, "relative w-40")}>
                          {live && !selectable && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-bad" />}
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
                        {deletable && (
                          <td className={cx(tdFlush, "text-right")}>
                            <RowActions label={`the incident of ${incident.endpoint_name}`} onDelete={() => setDeleting([incident.id])} />
                          </td>
                        )}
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
