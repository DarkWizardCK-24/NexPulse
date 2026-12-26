"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ConfirmDelete, RowActions } from "@/components/admin";
import { Button, Dialog, Field, Input, Notice, Select } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { interval } from "@/lib/format";
import { INTERVALS } from "@/lib/options";
import type { Credential, Monitor, MonitorUpdate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

/** How often and how strictly an endpoint is checked. */
export function MonitorSettingsForm({ monitor, onSave }: { monitor: Monitor; onSave: (body: MonitorUpdate) => Promise<unknown> }) {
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
  );
}

/** Deleting a monitor: the endpoint itself stays in its project. */
export function DeleteMonitor({ monitor, open, onClose, onDeleted }: { monitor: Monitor; open: boolean; onClose: () => void; onDeleted?: () => void }) {
  const { base } = useWorkspace();
  return (
    <ConfirmDelete
      open={open}
      onClose={onClose}
      what="monitor"
      name={monitor.endpoint_name}
      typeName={false}
      url={`${base}/monitors/${monitor.id}`}
      onDeleted={onDeleted}
      consequences={
        <>
          Stops checking <span className="font-medium break-all text-text">{monitor.endpoint_name}</span> and deletes its check history and uptime. The
          endpoint stays in {monitor.project_name}, so you can monitor it again later.
        </>
      }
    />
  );
}

/** Edit and delete buttons for a monitor in a list, with their dialogs. */
export function MonitorActions({ monitor }: { monitor: Monitor }) {
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const update = useMutation({
    mutationFn: (body: MonitorUpdate) => api<Monitor>(`${base}/monitors/${monitor.id}`, { method: "PATCH", body }),
    onSuccess: () => {
      for (const key of ["monitor", "monitors", "dashboard"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
  return (
    <>
      <RowActions
        label={`the monitor of ${monitor.endpoint_name}`}
        onEdit={can("developer") ? () => setOpen("edit") : undefined}
        onDelete={can("admin") ? () => setOpen("delete") : undefined}
      />
      <Dialog open={open === "edit"} onClose={() => setOpen(null)} title="Check settings" description={monitor.endpoint_name}>
        <MonitorSettingsForm monitor={monitor} onSave={(body) => update.mutateAsync(body)} />
      </Dialog>
      <DeleteMonitor monitor={monitor} open={open === "delete"} onClose={() => setOpen(null)} />
    </>
  );
}
