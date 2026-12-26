"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDelete } from "@/components/admin";
import { Button, Code, cx, EndpointName, Field, Figure, Input, Loading, Notice, PageHeader, Section } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { dateTime, duration } from "@/lib/format";
import type { IncidentDetail } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const EVENT_TEXT: Record<IncidentDetail["timeline"][number]["kind"], string> = {
  opened: "Went down",
  acknowledged: "Acknowledged",
  resolved: "Resolved",
  notified: "Email sent",
  notification_failed: "Email failed",
};

const RESOLUTION_TEXT: Record<string, string> = {
  recovered: "Recovered on its own",
  manual: "Resolved by hand",
  monitoring_stopped: "Monitoring stopped",
};

const DELIVERY_TEXT = { pending: "Waiting to send", sent: "Sent", failed: "Failed", suppressed: "Not sent: hourly limit", skipped: "Not sent" };

export default function IncidentPage() {
  const { incidentId } = useParams<{ incidentId: string }>();
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const url = `${base}/incidents/${incidentId}`;
  const router = useRouter();
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState(false);
  const incident = useQuery({ queryKey: ["incident", url], queryFn: () => api<IncidentDetail>(url), refetchInterval: 30_000 });

  const act = useMutation({
    mutationFn: (action: "acknowledge" | "resolve") =>
      api<IncidentDetail>(`${url}/${action}`, { method: "POST", body: action === "resolve" ? { note: note.trim() || null } : undefined }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["incident", url], updated);
      void queryClient.invalidateQueries({ queryKey: ["incidents"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  if (incident.isPending) return <Loading />;
  if (incident.isError) return <Notice tone="error">{errorText(incident.error)}</Notice>;
  const i = incident.data;
  const open = i.status !== "resolved";

  return (
    <>
      <PageHeader
        back={{ href: "/incidents", label: "Incidents" }}
        title={<EndpointName title name={i.endpoint_name} />}
        description={
          <>
            <Link href={`/projects/${i.project_id}`} className="hover:text-text">
              {i.project_name}
            </Link>{" "}
            ({i.environment}), <Code>{i.url}</Code>
          </>
        }
        actions={
          can("admin") ? (
            <Button variant="danger" onClick={() => setDeleting(true)}>
              Delete
            </Button>
          ) : undefined
        }
      />
      <ConfirmDelete
        open={deleting}
        onClose={() => setDeleting(false)}
        what="incident"
        name={i.endpoint_name}
        typeName={false}
        url={url}
        onDeleted={() => router.replace("/incidents")}
        consequences={
          open
            ? "Deletes the record of this outage and its timeline. The endpoint is still down: no new incident opens until it recovers and fails again."
            : "Deletes the record of this outage and its timeline."
        }
      />

      <p className={cx("text-[2rem] leading-tight font-semibold tracking-[-0.02em]", open ? "text-bad" : "text-ok")}>
        {open ? `Down for ${duration(i.duration_seconds)} so far` : `Back up after ${duration(i.duration_seconds)}`}
      </p>
      {i.cause && <p className="mt-2 text-muted">Cause: {i.cause}</p>}

      <dl className="mt-8 grid grid-cols-2 gap-6 rounded-xl bg-panel px-6 py-5 ring-1 ring-line md:grid-cols-3">
        <Figure label="Went down" value={<span className="text-lg">{dateTime(i.started_at)}</span>} />
        <Figure
          label={open ? "Status" : "Resolved"}
          value={<span className="text-lg">{open ? (i.status === "acknowledged" ? "Acknowledged" : "Open") : dateTime(i.resolved_at!)}</span>}
          sub={i.resolution ? RESOLUTION_TEXT[i.resolution] : undefined}
        />
        <Figure label="Endpoint" value={<Link href={`/monitors/${i.monitor_id}`} className="text-lg text-ice hover:underline">See its health</Link>} />
      </dl>

      {open && can("developer") && (
        <Section title="Respond" description="Acknowledge to show you're on it. It resolves by itself when the endpoint recovers, or resolve it by hand.">
          <div className="flex flex-wrap items-end gap-3">
            {i.status === "open" && (
              <Button busy={act.isPending && act.variables === "acknowledge"} onClick={() => act.mutate("acknowledge")}>
                Acknowledge
              </Button>
            )}
            <Field label="Note (optional)" className="w-full max-w-md">
              {(id) => <Input id={id} maxLength={300} placeholder="What you did" value={note} onChange={(e) => setNote(e.target.value)} />}
            </Field>
            <Button variant="primary" busy={act.isPending && act.variables === "resolve"} onClick={() => act.mutate("resolve")}>
              Resolve
            </Button>
          </div>
          {act.isError && (
            <Notice tone="error" className="mt-3">
              {errorText(act.error)}
            </Notice>
          )}
        </Section>
      )}

      <div className="mt-10 grid gap-12 lg:grid-cols-2">
        <Section title="Timeline">
          <ol className="relative ml-1 border-l border-line">
            {i.timeline.map((event, index) => (
              <li key={`${event.at}-${index}`} className="relative pb-5 pl-5 last:pb-0">
                <span
                  aria-hidden
                  className={cx(
                    "absolute top-1.5 -left-[5px] size-2.5 rounded-full",
                    event.kind === "opened" || event.kind === "notification_failed" ? "bg-bad" : event.kind === "resolved" ? "bg-ok" : "bg-line",
                  )}
                />
                <p className="text-sm">{EVENT_TEXT[event.kind]}</p>
                <p className="text-xs text-faint">
                  {dateTime(event.at)}
                  {event.message && `: ${event.message}`}
                </p>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Emails">
          {i.notifications.length === 0 ? (
            <p className="text-sm text-muted">No emails for this incident. Check Alerts &amp; settings if you expected one.</p>
          ) : (
            <ul>
              {i.notifications.map((n) => (
                <li key={n.id} className="border-t border-line py-2.5 text-sm">
                  <p>{n.subject}</p>
                  <p className={cx("text-xs", n.status === "sent" ? "text-faint" : n.status === "pending" ? "text-muted" : "text-warn")}>
                    {DELIVERY_TEXT[n.status]}
                    {n.status === "sent" && n.sent_at && ` ${dateTime(n.sent_at)} to ${n.recipients.join(", ")}`}
                    {n.last_error && n.status !== "sent" && `: ${n.last_error}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
