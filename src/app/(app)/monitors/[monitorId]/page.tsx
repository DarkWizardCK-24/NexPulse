"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ResponseChart } from "@/components/charts";
import { beatsFromHistory } from "@/components/pulse";
import {
  Button,
  Card,
  Code,
  cx,
  EndpointName,
  Field,
  Input,
  Loading,
  Meter,
  Method,
  Notice,
  PageHeader,
  Segmented,
  Select,
  Stat,
  StatusLabel,
  StatusMark,
  statusTextColor,
  tdFlush,
  thFlush,
} from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, dateTime, interval, ms, pct, STATUS_TEXT, until } from "@/lib/format";
import { INTERVALS } from "@/lib/options";
import type { CheckNowResult, CheckResult, Credential, History, MonitorDetail, MonitorUpdate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

type Range = "24h" | "7d" | "30d";

function uptimeTone(value: number | null): string {
  if (value === null) return "text-muted";
  return value >= 99.5 ? "text-ok" : value >= 95 ? "text-warn" : "text-bad";
}

export default function MonitorPage() {
  const { monitorId } = useParams<{ monitorId: string }>();
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const url = `${base}/monitors/${monitorId}`;
  const [range, setRange] = useState<Range>("24h");
  const [failuresOnly, setFailuresOnly] = useState(false);

  const monitor = useQuery({ queryKey: ["monitor", url], queryFn: () => api<MonitorDetail>(url), refetchInterval: 30_000 });
  const history = useQuery({
    queryKey: ["history", url, range],
    queryFn: () => api<History>(`${url}/history`, { query: { range } }),
    refetchInterval: 60_000,
  });
  const results = useQuery({
    queryKey: ["results", url, failuresOnly],
    queryFn: () => api<CheckResult[]>(`${url}/results`, { query: { limit: 30, failures_only: failuresOnly } }),
    refetchInterval: 30_000,
  });

  const refresh = () => {
    for (const key of ["monitor", "history", "results", "monitors", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
  };
  const check = useMutation({ mutationFn: () => api<CheckNowResult>(`${url}/check`, { method: "POST" }), onSuccess: refresh });
  const update = useMutation({
    mutationFn: (body: MonitorUpdate) => api<MonitorDetail>(url, { method: "PATCH", body }),
    onSuccess: refresh,
  });

  if (monitor.isPending) return <Loading />;
  if (monitor.isError) return <Notice tone="error">{errorText(monitor.error)}</Notice>;
  const m = monitor.data;
  const shownStatus = m.paused ? "paused" : m.status;

  return (
    <>
      <PageHeader
        back={{ href: `/projects/${m.project_id}`, label: m.project_name }}
        title={
          <span className="flex flex-wrap items-baseline gap-3">
            <Method method={m.method} />
            <EndpointName title name={m.endpoint_name.replace(/^[A-Z]+ (?=\/)/, "")} />
          </span>
        }
        description={<Code>{m.url}</Code>}
        actions={
          can("developer") ? (
            <>
              <Button variant="primary" busy={check.isPending} onClick={() => check.mutate()}>
                {check.isPending ? "Checking…" : "Check now"}
              </Button>
              <Button busy={update.isPending} onClick={() => update.mutate({ paused: !m.paused })}>
                {m.paused ? "Resume checks" : "Pause checks"}
              </Button>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-panel px-5 py-4 ring-1 ring-line">
        <p className={cx("text-xl leading-none font-semibold tracking-[-0.01em]", statusTextColor[shownStatus])}>
          <StatusLabel status={m.status} paused={m.paused} className="gap-3 [&>span:first-child]:size-3" />
        </p>
        <p className="text-muted">
          {m.paused ? "Checks are paused." : `Since ${dateTime(m.status_since)}. ${interval(m.interval_seconds)}, next ${until(m.next_check_at).toLowerCase()}.`}
        </p>
      </div>
      {m.last_error && m.status !== "operational" && (
        <Notice tone={m.status === "down" ? "error" : "warn"} className="mt-4">
          {m.last_error}
        </Notice>
      )}
      {check.isError && (
        <Notice tone="error" className="mt-4">
          {errorText(check.error)}
        </Notice>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Uptime · 24 h" icon="shield" value={pct(m.uptime.last_24h)} tone={uptimeTone(m.uptime.last_24h)}>
          <Meter value={m.uptime.last_24h} />
        </Stat>
        <Stat label="Uptime · 7 d" value={pct(m.uptime.last_7d)} tone={uptimeTone(m.uptime.last_7d)}>
          <Meter value={m.uptime.last_7d} />
        </Stat>
        <Stat label="Uptime · 30 d" value={pct(m.uptime.last_30d)} tone={uptimeTone(m.uptime.last_30d)}>
          <Meter value={m.uptime.last_30d} />
        </Stat>
        <Stat label="Avg response · 24 h" icon="bolt" value={ms(m.avg_response_ms_24h)} sub={`Slow above ${ms(m.degraded_after_ms)}`} />
        <Stat
          label="Last check"
          icon="clock"
          value={ms(m.last_response_ms)}
          tone={m.last_response_ms !== null && m.last_response_ms > m.degraded_after_ms ? "text-warn" : undefined}
          sub={`${m.last_http_status !== null ? `HTTP ${m.last_http_status} · ` : ""}${ago(m.last_checked_at)}`}
        />
      </dl>

      <Card
        className="mt-5"
        title="Response time"
        description={history.data ? `Average per ${history.data.bucket}, with uptime underneath` : undefined}
        actions={
          <Segmented
            label="Period"
            value={range}
            onChange={setRange}
            options={[
              { id: "24h", label: "24 h" },
              { id: "7d", label: "7 d" },
              { id: "30d", label: "30 d" },
            ]}
          />
        }
      >
        {history.isPending ? (
          <Loading />
        ) : history.isError ? (
          <Notice tone="error">{errorText(history.error)}</Notice>
        ) : (
          <ResponseChart
            beats={beatsFromHistory(history.data.buckets, range)}
            threshold={m.degraded_after_ms}
            label={`Response time and uptime of this endpoint over the last ${range}`}
          />
        )}
      </Card>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <Card
          title="Recent checks"
          description="The latest 30, newest first"
          flush
          actions={
            <Segmented
              label="Which checks"
              value={failuresOnly ? "failed" : "all"}
              onChange={(v) => setFailuresOnly(v === "failed")}
              options={[
                { id: "all", label: "All" },
                { id: "failed", label: "Failures" },
              ]}
            />
          }
        >
          {results.isPending ? (
            <Loading />
          ) : results.isError ? (
            <div className="p-5">
              <Notice tone="error">{errorText(results.error)}</Notice>
            </div>
          ) : results.data.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted">{failuresOnly ? "No failed checks in the last 7 days." : "No checks yet."}</p>
          ) : (
            <div className="max-h-[32rem] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-[1]">
                  <tr>
                    <th className={thFlush}>Result</th>
                    <th className={thFlush}>When</th>
                    <th className={cx(thFlush, "text-right")}>Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {results.data.map((r) => (
                    <tr key={r.checked_at} className="hover:bg-raised/40">
                      <td className={tdFlush}>
                        <span
                          title={
                            r.outcome === "up" && (r.http_status === 401 || r.http_status === 403)
                              ? "It answered with a login prompt, so it is up. Add a monitoring credential to test what it returns when signed in."
                              : undefined
                          }
                          className={cx(
                            "inline-flex h-6 items-center gap-1.5 rounded-md px-2 font-code text-xs ring-1 ring-inset",
                            r.outcome === "up" ? "bg-ok/10 text-ok ring-ok/25" : r.outcome === "slow" ? "bg-warn/10 text-warn ring-warn/25" : "bg-bad/12 text-bad ring-bad/30",
                          )}
                        >
                          {r.http_status !== null ? r.http_status : "ERR"}
                          <span className="font-sans">
                            {r.outcome === "up" && (r.http_status === 401 || r.http_status === 403)
                              ? "Protected"
                              : r.outcome === "up"
                                ? "OK"
                                : r.outcome === "slow"
                                  ? "Slow"
                                  : "Failed"}
                          </span>
                        </span>
                        {r.error && <span className="mt-1 block text-xs text-muted">{r.error}</span>}
                      </td>
                      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>
                        {dateTime(r.checked_at)}
                        {r.trigger === "manual" && <span className="ml-2 rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">manual</span>}
                      </td>
                      <td className={cx(tdFlush, "text-right whitespace-nowrap tabular-nums")}>{r.response_ms !== null ? ms(r.response_ms) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="grid content-start gap-5">
          <Card title="Status changes" flush>
            {m.recent_changes.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted">No changes yet.</p>
            ) : (
              <ol className="px-5 py-2">
                {m.recent_changes.map((c) => (
                  <li key={c.changed_at} className="relative border-l border-line-soft py-2.5 pl-5 text-sm">
                    <StatusMark status={c.to_status} className="absolute top-[1.05rem] -left-[5.5px] ring-4 ring-panel" />
                    <span className={statusTextColor[c.to_status]}>{STATUS_TEXT[c.to_status]}</span>
                    <span className="mt-0.5 block text-xs text-faint">
                      {dateTime(c.changed_at)}
                      {c.reason && ` · ${c.reason}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {can("developer") && <MonitorSettings monitor={m} onSave={(body) => update.mutateAsync(body)} />}
        </div>
      </div>
      {m.status === "down" && (
        <p className="mt-10 text-sm text-muted">
          An incident is open for this outage.{" "}
          <Link href="/incidents" className="text-ice hover:underline">
            See incidents
          </Link>
        </p>
      )}
    </>
  );
}

function MonitorSettings({ monitor, onSave }: { monitor: MonitorDetail; onSave: (body: MonitorUpdate) => Promise<unknown> }) {
  const { base } = useWorkspace();
  const [form, setForm] = useState({
    interval_seconds: monitor.interval_seconds,
    timeout_ms: monitor.timeout_ms,
    degraded_after_ms: monitor.degraded_after_ms,
    failure_threshold: monitor.failure_threshold,
    credential_id: monitor.credential_id ?? "",
  });
  const [state, setState] = useState<{ saving: boolean; error: string | null; saved: boolean }>({ saving: false, error: null, saved: false });
  const credentials = useQuery({
    queryKey: ["credentials", `${base}/projects/${monitor.project_id}`],
    queryFn: () => api<Credential[]>(`${base}/projects/${monitor.project_id}/credentials`),
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState({ saving: true, error: null, saved: false });
    try {
      await onSave({ ...form, credential_id: form.credential_id || null });
      setState({ saving: false, error: null, saved: true });
    } catch (error) {
      setState({ saving: false, error: errorText(error), saved: false });
    }
  }

  const numberField = (key: "timeout_ms" | "degraded_after_ms" | "failure_threshold", min: number, max: number) =>
    function NumberInput(id: string) {
      return (
        <Input id={id} type="number" min={min} max={max} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
      );
    };

  return (
    <Card title="Check settings">
        <form onSubmit={submit} className="grid gap-4">
          <Field label="How often">
            {(id) => (
              <Select id={id} value={form.interval_seconds} onChange={(e) => setForm({ ...form, interval_seconds: Number(e.target.value) })}>
                {INTERVALS.map((s) => (
                  <option key={s} value={s}>
                    {interval(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Slow after (ms)">{numberField("degraded_after_ms", 100, 60000)}</Field>
            <Field label="Give up after (ms)">{numberField("timeout_ms", 1000, 30000)}</Field>
          </div>
          <Field label="Failures in a row before Down" hint="2 avoids alerts for a single blip.">
            {numberField("failure_threshold", 1, 10)}
          </Field>
          <Field label="Credential" hint={monitor.requires_auth ? "This endpoint needs sign-in." : undefined}>
            {(id) => (
              <Select id={id} value={form.credential_id} onChange={(e) => setForm({ ...form, credential_id: e.target.value })}>
                <option value="">None</option>
                {credentials.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {state.error && <Notice tone="error">{state.error}</Notice>}
          {state.saved && <Notice tone="ok">Saved. The next check uses these settings.</Notice>}
          <div>
            <Button type="submit" variant="primary" busy={state.saving}>
              Save settings
            </Button>
          </div>
        </form>
    </Card>
  );
}
