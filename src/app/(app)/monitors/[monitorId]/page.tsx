"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { beatsFromHistory, PulseStrip } from "@/components/pulse";
import { Button, Code, cx, EndpointName, Field, Figure, Input, Loading, Method, Notice, PageHeader, Panel, row, Section, Select, StatusLabel, statusTextColor, Tabs, td, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, dateTime, interval, ms, pct, until } from "@/lib/format";
import { INTERVALS } from "@/lib/options";
import type { CheckNowResult, CheckResult, Credential, History, MonitorDetail, MonitorUpdate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

type Range = "24h" | "7d" | "30d";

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

      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <p className={cx("text-[2rem] leading-none font-semibold tracking-[-0.02em]", statusTextColor[shownStatus])}>
          <StatusLabel status={m.status} paused={m.paused} className="gap-3 [&>span:first-child]:size-3.5" />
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

      <dl className="mt-8 grid grid-cols-2 gap-6 rounded-xl bg-panel px-6 py-5 ring-1 ring-line md:grid-cols-5">
        <Figure label="Uptime, 24 h" value={pct(m.uptime.last_24h)} />
        <Figure label="7 days" value={pct(m.uptime.last_7d)} />
        <Figure label="30 days" value={pct(m.uptime.last_30d)} />
        <Figure label="Average, 24 h" value={ms(m.avg_response_ms_24h)} />
        <Figure label="Last check" value={ms(m.last_response_ms)} sub={ago(m.last_checked_at)} />
      </dl>

      <Section
        title="History"
        actions={
          <div className="w-56">
            <Tabs
              label="Period"
              value={range}
              onChange={setRange}
              tabs={[
                { id: "24h", label: "24 hours" },
                { id: "7d", label: "7 days" },
                { id: "30d", label: "30 days" },
              ]}
            />
          </div>
        }
      >
        {history.isPending ? (
          <Loading />
        ) : history.isError ? (
          <Notice tone="error">{errorText(history.error)}</Notice>
        ) : (
          <PulseStrip
            beats={beatsFromHistory(history.data.buckets, range)}
            label={`Health over the last ${range}`}
            summary={`One bar per ${history.data.bucket}. Taller bars are slower; colour shows how many checks passed.`}
          />
        )}
      </Section>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <Section
          title="Checks"
          actions={
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" className="size-4 accent-[var(--color-ice)]" checked={failuresOnly} onChange={(e) => setFailuresOnly(e.target.checked)} />
              Failures only
            </label>
          }
        >
          {results.isPending ? (
            <Loading />
          ) : results.isError ? (
            <Notice tone="error">{errorText(results.error)}</Notice>
          ) : results.data.length === 0 ? (
            <p className="text-sm text-muted">{failuresOnly ? "No failed checks in the last 7 days." : "No checks yet."}</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Result</th>
                  <th className={cx(th, "text-right")}>Time</th>
                </tr>
              </thead>
              <tbody>
                {results.data.map((r) => (
                  <tr key={r.checked_at} className={row}>
                    <td className={cx(td, "whitespace-nowrap text-muted")}>
                      {dateTime(r.checked_at)}
                      {r.trigger === "manual" && <span className="ml-2 text-xs text-faint">by hand</span>}
                    </td>
                    <td className={td}>
                      <span className={r.outcome === "up" ? "text-ok" : r.outcome === "slow" ? "text-warn" : "text-bad"}>
                        {r.http_status !== null ? `HTTP ${r.http_status}` : r.outcome === "down" ? "No answer" : ""}
                      </span>
                      {r.error && <span className="block text-xs text-muted">{r.error}</span>}
                    </td>
                    <td className={cx(td, "text-right whitespace-nowrap")}>{r.response_ms !== null ? ms(r.response_ms) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Section>

        <div>
          <Section title="Status changes">
            {m.recent_changes.length === 0 ? (
              <p className="text-sm text-muted">No changes yet.</p>
            ) : (
              <ol>
                {m.recent_changes.map((c) => (
                  <li key={c.changed_at} className="border-t border-line py-2.5 text-sm">
                    <StatusLabel status={c.to_status} />
                    <span className="mt-0.5 block text-xs text-faint">
                      {dateTime(c.changed_at)}
                      {c.reason && `: ${c.reason}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>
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
    <Section title="Check settings" className="mt-10">
      <Panel>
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
      </Panel>
    </Section>
  );
}
