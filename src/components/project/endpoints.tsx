"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { RowActions } from "@/components/admin";
import { Button, Check, Code, cx, Dialog, Empty, Field, Input, LinkButton, Loading, Method, Notice, Pager, Panel, Select, StatusLabel, TextArea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useEndpointStats } from "@/components/project/overview";
import { uptimeBar, uptimeText } from "@/components/reports";
import { ms, pct } from "@/lib/format";
import { METHODS } from "@/lib/options";
import type { CheckNowResult, Endpoint, EndpointCreate, HttpMethod, Monitor, Page, Project, ReportRow } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const PAGE_SIZE = 50;
const hasPlaceholders = (path: string) => /\{[^}]+\}|(^|\/):\w/.test(path);
// POST, PUT, PATCH and DELETE change data: every check sends a real request, so monitoring them needs a confirmation.
const writes = (method: HttpMethod) => !["GET", "HEAD", "OPTIONS"].includes(method);
const jsonProblem = (text: string) => {
  if (!text.trim()) return null;
  try {
    JSON.parse(text);
    return null;
  } catch {
    return "Not valid JSON yet.";
  }
};

/** The warning, request body and confirmation for checking a write endpoint. */
function WriteCheckFields({
  method,
  body,
  onBody,
  confirmed,
  onConfirm,
}: {
  method: HttpMethod;
  body: string;
  onBody: (value: string) => void;
  confirmed: boolean;
  onConfirm: (value: boolean) => void;
}) {
  const problem = jsonProblem(body);
  return (
    <div className="grid gap-3 rounded-lg border border-warn/40 bg-warn/5 p-3">
      <p className="text-sm text-muted">
        Every check sends a real <span className="font-medium text-text">{method}</span> request to your API. Point it at a test record, a
        sandbox, or a call that is safe to repeat.
      </p>
      {method !== "DELETE" && (
        <Field label="JSON body (optional)" hint={problem ?? "Sent with each check, as application/json."}>
          {(id) => (
            <TextArea id={id} rows={3} spellCheck={false} placeholder={'{"name": "nexpulse-check"}'} value={body} onChange={(e) => onBody(e.target.value)} />
          )}
        </Field>
      )}
      <Check checked={confirmed} onChange={onConfirm} label={`Yes, send a real ${method} on every check`} />
    </div>
  );
}

export function EndpointsTab({ project, projectUrl }: { project: Project; projectUrl: string }) {
  const { base, can } = useWorkspace();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "monitored" | "missing">("all");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const endpoints = useQuery({
    queryKey: ["endpoints", projectUrl, q, filter, page],
    queryFn: () =>
      api<Page<Endpoint>>(`${projectUrl}/endpoints`, {
        query: {
          q,
          monitored: filter === "monitored" ? true : undefined,
          missing: filter === "missing" ? true : undefined,
          page,
          page_size: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });
  const monitors = useQuery({
    queryKey: ["monitors", base, project.id],
    queryFn: () => api<Page<Monitor>>(`${base}/monitors`, { query: { project_id: project.id, page_size: 100 } }),
    refetchInterval: 30_000,
  });
  const byEndpoint = new Map((monitors.data?.items ?? []).map((m) => [m.endpoint_id, m]));
  const stats = useEndpointStats(project.id);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="Search" className="w-full max-w-xs">
          {(id) => (
            <Input
              id={id}
              type="search"
              placeholder="Path or name"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          )}
        </Field>
        <Field label="Show">
          {(id) => (
            <Select
              id={id}
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value as typeof filter);
                setPage(1);
              }}
            >
              <option value="all">All endpoints</option>
              <option value="monitored">Monitored only</option>
              <option value="missing">Missing from the last import</option>
            </Select>
          )}
        </Field>
        {can("developer") && (
          <div className="ml-auto flex gap-2">
            <Button onClick={() => setAdding((v) => !v)}>{adding ? "Close" : "Add by hand"}</Button>
            <LinkButton href={`/projects/${project.id}?tab=import`} variant="primary">
              Import endpoints
            </LinkButton>
          </div>
        )}
      </div>

      {adding && <AddEndpoint projectUrl={projectUrl} onDone={() => setAdding(false)} />}
      {problem && (
        <Notice tone="error" className="mb-4">
          {problem}
        </Notice>
      )}

      {endpoints.isPending ? (
        <Loading />
      ) : endpoints.isError ? (
        <Notice tone="error">{errorText(endpoints.error)}</Notice>
      ) : endpoints.data.total === 0 ? (
        q || filter !== "all" ? (
          <p className="py-6 text-sm text-muted">No endpoints match.</p>
        ) : (
          <Empty
            title="No endpoints yet"
            action={
              can("developer") && (
                <LinkButton href={`/projects/${project.id}?tab=import`} variant="primary">
                  Import endpoints
                </LinkButton>
              )
            }
          >
            Import them from your API&apos;s OpenAPI document (FastAPI serves one at /openapi.json) or a Postman
            collection, or add them one by one.
          </Empty>
        )
      ) : (
        <>
          <div className="overflow-hidden rounded-xl bg-panel ring-1 ring-line shadow-surface">
            <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-3">
              <p className="text-sm font-medium">
                {endpoints.data.total} endpoint{endpoints.data.total === 1 ? "" : "s"}
                <span className="ml-2 font-normal text-faint">{endpoints.data.items.filter((e) => e.monitor).length} monitored on this page</span>
              </p>
              <span className="hidden text-xs text-faint sm:block">Uptime and averages over the last 24 hours</span>
            </div>
            <div
              aria-hidden
              className="hidden grid-cols-[3.5rem_minmax(0,1fr)_11rem_9rem_17.5rem] gap-x-4 border-b border-line-soft bg-deep/40 px-5 py-2 text-[11px] font-medium tracking-wide text-faint uppercase lg:grid"
            >
              <span>Method</span>
              <span>Path</span>
              <span>Status</span>
              <span>Uptime · 24 h</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="divide-y divide-line-soft">
              {endpoints.data.items.map((endpoint) => (
                <EndpointRow
                  key={endpoint.id}
                  endpoint={endpoint}
                  monitor={byEndpoint.get(endpoint.id)}
                  stats={stats.get(endpoint.id)}
                  projectUrl={projectUrl}
                  onProblem={setProblem}
                />
              ))}
            </ul>
          </div>
          <Pager page={page} pageSize={PAGE_SIZE} total={endpoints.data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}

function EndpointRow({
  endpoint,
  monitor,
  stats,
  projectUrl,
  onProblem,
}: {
  endpoint: Endpoint;
  monitor?: Monitor;
  stats?: ReportRow;
  projectUrl: string;
  onProblem: (message: string | null) => void;
}) {
  const { can } = useWorkspace();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [askPath, setAskPath] = useState(false);
  const [checkPath, setCheckPath] = useState(endpoint.check_path ?? endpoint.path.replace(/\{[^}]+\}|:\w+/g, "1"));
  const write = writes(endpoint.method);
  const [askWrite, setAskWrite] = useState(false);
  const [writeBody, setWriteBody] = useState(endpoint.check_body ?? "");
  const [writeStatus, setWriteStatus] = useState(endpoint.expected_status);
  const [writeOk, setWriteOk] = useState(false);
  // A write endpoint can be checked once someone has confirmed it.
  const checkable = !write || endpoint.allow_writes;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["endpoints", projectUrl] });
    void queryClient.invalidateQueries({ queryKey: ["monitors"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const update = useMutation({
    mutationFn: (body: Partial<EndpointCreate>) =>
      api<Endpoint>(`${projectUrl}/endpoints/${endpoint.id}`, { method: "PATCH", body }),
    onSuccess: () => {
      onProblem(null);
      setAskPath(false);
      setAskWrite(false);
      refresh();
    },
    onError: (error) => onProblem(errorText(error)),
  });
  const remove = useMutation({
    mutationFn: () => api<void>(`${projectUrl}/endpoints/${endpoint.id}`, { method: "DELETE" }),
    onSuccess: refresh,
    onError: (error) => onProblem(errorText(error)),
  });
  const check = useMutation({
    mutationFn: () => api<CheckNowResult>(`${projectUrl}/endpoints/${endpoint.id}/check`, { method: "POST" }),
    onSuccess: (result) => {
      if (result.stored) refresh();
    },
  });

  function toggleMonitor(on: boolean) {
    if (on && write && !endpoint.allow_writes) {
      setAskWrite(true);
      return;
    }
    if (on && hasPlaceholders(endpoint.path) && !endpoint.check_path) {
      setAskPath(true);
      return;
    }
    update.mutate({ monitor: on });
  }

  const result = check.data?.result;

  return (
    <li className="px-5 py-3.5 transition-colors hover:bg-raised/30">
      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 lg:grid-cols-[3.5rem_minmax(0,1fr)_11rem_9rem_17.5rem]">
        <span>
          <Method method={endpoint.method} />
        </span>
        <div className="min-w-0">
          <Code>{endpoint.path}</Code>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-faint">
            {endpoint.name !== `${endpoint.method} ${endpoint.path}` && <span className="mr-1 truncate">{endpoint.name}</span>}
            {endpoint.tag && <span className="rounded bg-raised px-1.5 py-0.5 text-muted">{endpoint.tag}</span>}
            {endpoint.requires_auth && <span className="rounded bg-raised px-1.5 py-0.5 text-muted">needs sign-in</span>}
            {endpoint.allow_writes && <span className="rounded bg-warn/10 px-1.5 py-0.5 text-warn">real {endpoint.method} checks</span>}
            {endpoint.missing_from_source && <span className="rounded bg-warn/10 px-1.5 py-0.5 text-warn">not in the last import</span>}
            {endpoint.deprecated && <span className="rounded bg-raised px-1.5 py-0.5 text-muted line-through">deprecated</span>}
          </p>
        </div>
        <div className="col-start-2 text-sm lg:col-start-auto">
          {endpoint.monitor ? (
            monitor ? (
              <Link href={`/monitors/${monitor.id}`} className="hover:text-ice">
                <StatusLabel status={monitor.status} paused={monitor.paused} />
                {monitor.last_response_ms !== null && <span className="ml-6 block text-xs text-faint">{ms(monitor.last_response_ms)}</span>}
              </Link>
            ) : (
              <span className="text-muted">Starts within a minute</span>
            )
          ) : (
            <StatusLabel status="not_monitored" className="text-muted" />
          )}
        </div>
        <div className="col-start-2 text-sm lg:col-start-auto">
          {stats && stats.checks > 0 ? (
            <>
              <span className={cx("font-medium tabular-nums", uptimeText(stats.uptime))}>{pct(stats.uptime)}</span>
              <span className="ml-2 text-xs text-faint tabular-nums">{ms(stats.avg_ms)} avg</span>
              <span aria-hidden className="mt-1.5 block h-1 max-w-32 overflow-hidden rounded-full bg-line-soft">
                <span className={cx("block h-full", uptimeBar(stats.uptime))} style={{ width: `${stats.uptime ?? 0}%` }} />
              </span>
            </>
          ) : (
            <span className="text-xs text-faint">{endpoint.monitor ? "No checks yet" : "—"}</span>
          )}
        </div>
        <div className="col-start-2 flex items-center gap-2 lg:col-start-auto lg:justify-end">
          {checkable && (
            <Button onClick={() => check.mutate()} busy={check.isPending} disabled={hasPlaceholders(endpoint.path) && !endpoint.check_path}>
              {check.isPending ? "Checking…" : "Check now"}
            </Button>
          )}
          {can("developer") && (
            <Button onClick={() => toggleMonitor(!endpoint.monitor)} busy={update.isPending}>
              {endpoint.monitor ? "Stop" : "Monitor"}
            </Button>
          )}
          {can("developer") && (
            <RowActions
              label={`${endpoint.method} ${endpoint.path}`}
              onEdit={() => setEditing(true)}
              onDelete={() => {
                if (!remove.isPending && window.confirm(`Delete ${endpoint.method} ${endpoint.path}? Its monitoring stops too.`)) remove.mutate();
              }}
            />
          )}
        </div>
      </div>

      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit endpoint" description={`${endpoint.method} ${endpoint.path}`}>
        <EditEndpoint
          endpoint={endpoint}
          projectUrl={projectUrl}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onProblem(null);
            refresh();
          }}
        />
      </Dialog>

      {askPath && (
        <form
          className="mt-3 flex flex-wrap items-end gap-3 lg:pl-[4.5rem]"
          onSubmit={(event) => {
            event.preventDefault();
            update.mutate({ monitor: true, check_path: checkPath });
          }}
        >
          <Field label="Real path to check" hint="The path has placeholders, so give one concrete example to call." className="w-full max-w-md">
            {(id) => <Input id={id} code required value={checkPath} onChange={(e) => setCheckPath(e.target.value)} />}
          </Field>
          <Button type="submit" variant="primary" busy={update.isPending}>
            Monitor this path
          </Button>
          <Button onClick={() => setAskPath(false)}>Cancel</Button>
        </form>
      )}

      {askWrite && (
        <form
          className="mt-3 grid max-w-2xl gap-3 lg:pl-[4.5rem]"
          onSubmit={(event) => {
            event.preventDefault();
            const needsPath = hasPlaceholders(endpoint.path) && !endpoint.check_path;
            update.mutate({
              monitor: true,
              allow_writes: true,
              check_body: writeBody.trim() || null,
              expected_status: writeStatus,
              ...(needsPath ? { check_path: checkPath } : {}),
            });
          }}
        >
          <WriteCheckFields method={endpoint.method} body={writeBody} onBody={setWriteBody} confirmed={writeOk} onConfirm={setWriteOk} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Healthy answer" hint="e.g. 201 for a create, 204 for a delete.">
              {(id) => <Input id={id} type="number" min={100} max={599} value={writeStatus} onChange={(e) => setWriteStatus(Number(e.target.value))} />}
            </Field>
            {hasPlaceholders(endpoint.path) && !endpoint.check_path && (
              <Field label="Real path to check" hint="The path has placeholders.">
                {(id) => <Input id={id} code required value={checkPath} onChange={(e) => setCheckPath(e.target.value)} />}
              </Field>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" busy={update.isPending} disabled={!writeOk || jsonProblem(writeBody) !== null}>
              Monitor this {endpoint.method}
            </Button>
            <Button onClick={() => setAskWrite(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {check.isError && <p className="mt-2 text-sm lg:pl-[4.5rem] text-bad">{errorText(check.error)}</p>}
      {result && (
        <p className={cx("mt-2 text-sm lg:pl-[4.5rem]", result.outcome === "up" ? "text-ok" : result.outcome === "slow" ? "text-warn" : "text-bad")}>
          {result.outcome === "up" ? "Working" : result.outcome === "slow" ? "Slow" : "Failed"}
          {result.http_status !== null && `: HTTP ${result.http_status}`}
          {result.response_ms !== null && ` in ${ms(result.response_ms)}`}
          {result.error && <span className="text-muted">. {result.error}</span>}
        </p>
      )}
    </li>
  );
}

/** Change an endpoint's details. Only what changed is sent. */
function EditEndpoint({
  endpoint,
  projectUrl,
  onCancel,
  onSaved,
}: {
  endpoint: Endpoint;
  projectUrl: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    method: endpoint.method,
    path: endpoint.path,
    name: endpoint.name,
    tag: endpoint.tag ?? "",
    description: endpoint.description ?? "",
    expected_status: endpoint.expected_status,
    requires_auth: endpoint.requires_auth,
    check_path: endpoint.check_path ?? "",
    check_body: endpoint.check_body ?? "",
  });
  const methodChanged = form.method !== endpoint.method;
  // The "send real requests" confirmation was given for the old method, so a new write method has to be confirmed again.
  const needsConfirming = methodChanged && writes(form.method);
  const sendsBody = endpoint.allow_writes && !methodChanged && endpoint.method !== "DELETE";

  const changes: Partial<EndpointCreate> = {};
  if (methodChanged) changes.method = form.method;
  if (form.path.trim() !== endpoint.path) changes.path = form.path.trim();
  if (form.name.trim() !== endpoint.name) changes.name = form.name.trim();
  if (form.tag.trim() !== (endpoint.tag ?? "")) changes.tag = form.tag.trim() || null;
  if (form.description.trim() !== (endpoint.description ?? "").trim()) changes.description = form.description.trim() || null;
  if (form.expected_status !== endpoint.expected_status) changes.expected_status = form.expected_status;
  if (form.requires_auth !== endpoint.requires_auth) changes.requires_auth = form.requires_auth;
  if (form.check_path.trim() !== (endpoint.check_path ?? "")) changes.check_path = form.check_path.trim() || null;
  if (sendsBody && form.check_body.trim() !== (endpoint.check_body ?? "").trim()) changes.check_body = form.check_body.trim() || null;
  if (needsConfirming) {
    changes.monitor = false;
    changes.allow_writes = false;
  }

  const save = useMutation({
    mutationFn: () => api<Endpoint>(`${projectUrl}/endpoints/${endpoint.id}`, { method: "PATCH", body: changes }),
    onSuccess: onSaved,
  });

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <Field label="Method">
          {(id) => (
            <Select id={id} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as HttpMethod })}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Path">{(id) => <Input id={id} code required value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} />}</Field>
      </div>
      {needsConfirming && endpoint.monitor && (
        <Notice tone="warn">
          Monitoring stops when you save, because checks would send real {form.method} requests. Turn it on again to confirm that.
        </Notice>
      )}
      <Field label="Name">
        {(id) => <Input id={id} required maxLength={200} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
      </Field>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field label="Group (optional)">
          {(id) => <Input id={id} maxLength={100} value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} />}
        </Field>
        <Field label="Healthy answer" hint="The HTTP status a working endpoint returns.">
          {(id) => (
            <Input
              id={id}
              type="number"
              required
              min={100}
              max={599}
              value={form.expected_status}
              onChange={(e) => setForm({ ...form, expected_status: Number(e.target.value) })}
            />
          )}
        </Field>
      </div>
      <Field label="Real path to check (optional)" hint="Needed when the path has placeholders, e.g. /orders/1.">
        {(id) => <Input id={id} code value={form.check_path} onChange={(e) => setForm({ ...form, check_path: e.target.value })} />}
      </Field>
      {sendsBody && (
        <Field label="JSON body (optional)" hint={jsonProblem(form.check_body) ?? "Sent with each check."}>
          {(id) => <TextArea id={id} rows={3} spellCheck={false} value={form.check_body} onChange={(e) => setForm({ ...form, check_body: e.target.value })} />}
        </Field>
      )}
      <Field label="Description (optional)">
        {(id) => (
          <TextArea id={id} rows={2} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        )}
      </Field>
      <Check
        checked={form.requires_auth}
        onChange={(v) => setForm({ ...form, requires_auth: v })}
        label="Needs sign-in"
        hint="Checks will use this project's credential."
      />
      {save.isError && <Notice tone="error">{errorText(save.error)}</Notice>}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          type="submit"
          variant="primary"
          busy={save.isPending}
          disabled={Object.keys(changes).length === 0 || (sendsBody && jsonProblem(form.check_body) !== null)}
        >
          Save changes
        </Button>
      </div>
    </form>
  );
}

function AddEndpoint({ projectUrl, onDone }: { projectUrl: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EndpointCreate>({
    method: "GET",
    path: "",
    name: "",
    expected_status: 200,
    requires_auth: false,
    monitor: true,
    check_path: null,
    allow_writes: false,
  });
  const [body, setBody] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const write = writes(form.method);
  const needsPath = form.monitor && hasPlaceholders(form.path);
  const blocked = Boolean(form.monitor && write && (!confirmed || jsonProblem(body)));
  const add = useMutation({
    mutationFn: () =>
      api<Endpoint>(`${projectUrl}/endpoints`, {
        method: "POST",
        body: {
          ...form,
          name: form.name || null,
          check_path: needsPath ? form.check_path : null,
          allow_writes: Boolean(form.monitor && write && confirmed),
          check_body: form.monitor && write && body.trim() ? body : null,
        },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["endpoints", projectUrl] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onDone();
    },
  });

  return (
    <Panel className="mb-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate();
        }}
        className="grid gap-5 md:grid-cols-[8rem_1fr_1fr]"
      >
        <Field label="Method">
          {(id) => (
            <Select id={id} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as HttpMethod })}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Path">
          {(id) => (
            <Input id={id} code required placeholder="/orders/{id}" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} />
          )}
        </Field>
        <Field label="Name (optional)">
          {(id) => <Input id={id} maxLength={200} value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
        </Field>
        <Field label="Healthy answer" hint="The HTTP status a working endpoint returns.">
          {(id) => (
            <Input
              id={id}
              type="number"
              min={100}
              max={599}
              value={form.expected_status}
              onChange={(e) => setForm({ ...form, expected_status: Number(e.target.value) })}
            />
          )}
        </Field>
        <div className="grid content-end gap-3 md:col-span-2">
          <Check
            checked={form.requires_auth ?? false}
            onChange={(v) => setForm({ ...form, requires_auth: v })}
            label="Needs sign-in"
            hint="Checks will use this project's credential."
          />
          <Check
            checked={form.monitor ?? false}
            onChange={(v) => setForm({ ...form, monitor: v })}
            label="Monitor it"
            hint={write ? "Check it every 5 minutes with a real request (confirm below)." : "Check it every 5 minutes."}
          />
        </div>
        {form.monitor && write && (
          <div className="md:col-span-3">
            <WriteCheckFields method={form.method} body={body} onBody={setBody} confirmed={confirmed} onConfirm={setConfirmed} />
          </div>
        )}
        {needsPath && (
          <Field label="Real path to check" hint="The path has placeholders, so give one concrete example." className="md:col-span-3">
            {(id) => (
              <Input id={id} code required placeholder="/orders/1" value={form.check_path ?? ""} onChange={(e) => setForm({ ...form, check_path: e.target.value })} />
            )}
          </Field>
        )}
        {add.isError && (
          <Notice tone="error" className="md:col-span-3">
            {errorText(add.error)}
          </Notice>
        )}
        <div className="flex gap-2 md:col-span-3">
          <Button type="submit" variant="primary" busy={add.isPending} disabled={blocked}>
            Add endpoint
          </Button>
          <Button onClick={onDone}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}
