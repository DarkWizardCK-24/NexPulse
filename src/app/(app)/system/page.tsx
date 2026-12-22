"use client";

import { useQuery } from "@tanstack/react-query";
import { Button, Card, cx, Icon, LiveDot, Loading, Notice, PageHeader, row, StatusPill, statusTextColor, td, th } from "@/components/ui";
import { ApiError, api, errorText } from "@/lib/api";
import { ago, dateTime, ms, pct } from "@/lib/format";
import type { SystemHealth } from "@/lib/types";

export default function SystemPage() {
  const health = useQuery({
    queryKey: ["system-health"],
    queryFn: () => api<SystemHealth>("/api/system/health"),
    refetchInterval: 30_000,
  });

  if (health.isPending) return <Loading label="Checking NexPulse" />;
  if (health.isError) {
    const forbidden = health.error instanceof ApiError && health.error.status === 403;
    return (
      <>
        <PageHeader title="NexPulse health" />
        <Notice tone={forbidden ? "info" : "error"}>
          {forbidden ? "Only NexPulse operators can see this page." : errorText(health.error)}
        </Notice>
      </>
    );
  }
  const h = health.data;
  const q = h.questions;
  const answers: [string, string, boolean][] = [
    ["Is NexPulse working?", q.is_nexpulse_working ? "Yes" : "No", q.is_nexpulse_working],
    ["Are the databases connected?", q.database_connected ? "Yes" : "No", q.database_connected],
    ["Are background checks running?", q.background_tasks_running ? "Yes" : "No", q.background_tasks_running],
    [
      "Last failure",
      q.last_failure ? `${q.last_failure.component}, ${ago(q.last_failure.at)}${q.last_failure.error ? `: ${q.last_failure.error}` : ""}` : "None recorded",
      true,
    ],
  ];

  return (
    <>
      <PageHeader
        title="NexPulse health"
        description="NexPulse checking itself: its API, the background worker, its databases and sign-in."
        actions={
          <Button busy={health.isFetching} onClick={() => health.refetch()}>
            Check again
          </Button>
        }
      />
      <div className="flex items-center gap-3">
        <LiveDot tone={h.overall === "operational" ? "ok" : h.overall === "degraded" ? "warn" : "bad"} />
        <p className={cx("text-[1.9rem] leading-tight font-semibold tracking-[-0.02em]", statusTextColor[h.overall])}>{h.summary}.</p>
      </div>
      <p className="mt-1 text-sm text-faint">Checked {dateTime(h.checked_at)}</p>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2">
        {answers.map(([question, answer, good]) => (
          <div key={question} className="flex items-start gap-3 rounded-xl bg-panel p-4 ring-1 ring-line">
            <span className={cx("grid size-8 shrink-0 place-items-center rounded-lg ring-1", good ? "bg-ok/10 text-ok ring-ok/25" : "bg-bad/10 text-bad ring-bad/30")}>
              <Icon name={good ? "check" : "alert"} className="size-4" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm text-muted">{question}</dt>
              <dd className={cx("mt-0.5 font-medium break-words", good ? "text-text" : "text-bad")}>{answer}</dd>
            </div>
          </div>
        ))}
      </dl>

      <Card title="Parts" className="mt-6" flush>
        <div className="overflow-x-auto px-5">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr>
                <th className={th}>Part</th>
                <th className={th}>Now</th>
                <th className={cx(th, "text-right")}>Answer</th>
                <th className={cx(th, "text-right")}>Uptime, 24 h</th>
                <th className={th}>Last failure</th>
              </tr>
            </thead>
            <tbody>
              {h.components.map((c) => (
                <tr key={c.key} className={cx(row, "align-top")}>
                  <td className={td}>{c.name}</td>
                  <td className={td}>
                    <StatusPill status={c.status} />
                    {c.error && <span className="mt-0.5 block text-xs text-muted">{c.error}</span>}
                  </td>
                  <td className={cx(td, "text-right")}>{c.response_ms !== null ? ms(c.response_ms) : ""}</td>
                  <td className={cx(td, "text-right")}>{c.history_available ? pct(c.uptime_24h) : <span className="text-faint">No history yet</span>}</td>
                  <td className={cx(td, "text-muted")}>
                    {c.last_failure_at ? ago(c.last_failure_at) : "None"}
                    {c.recent_errors[0]?.error && <span className="block text-xs text-faint">{c.recent_errors[0].error}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {h.not_in_use.length > 0 && (
          <p className="border-t border-line-soft px-5 py-3 text-sm text-faint">Not in use yet, so not checked: {h.not_in_use.join(", ")}.</p>
        )}
      </Card>
    </>
  );
}
