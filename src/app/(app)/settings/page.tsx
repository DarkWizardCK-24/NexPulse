"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Check, cx, Field, Input, Loading, Notice, PageHeader, Panel, row, Section, td, TextArea, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { Delivery, NotificationSettings, NotificationSettingsUpdate, Workspace } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const KIND_TEXT = { down: "Down", recovered: "Recovered", degraded: "Problems", test: "Test" };
const STATUS_TEXT = { pending: "Waiting", sent: "Sent", failed: "Failed", suppressed: "Held back", skipped: "Not sent" };

export default function SettingsPage() {
  const { base } = useWorkspace();
  const settings = useQuery({
    queryKey: ["notifications", base],
    queryFn: () => api<NotificationSettings>(`${base}/notifications`),
  });

  return (
    <>
      <PageHeader title="Alerts & settings" />
      {settings.isPending ? (
        <Loading />
      ) : settings.isError ? (
        <Notice tone="error">{errorText(settings.error)}</Notice>
      ) : (
        <EmailAlerts settings={settings.data} />
      )}
      <Deliveries />
      <WorkspaceName />
    </>
  );
}

function EmailAlerts({ settings }: { settings: NotificationSettings }) {
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const editable = can("admin");
  const [form, setForm] = useState({
    email_enabled: settings.email_enabled,
    notify_recovery: settings.notify_recovery,
    notify_degraded: settings.notify_degraded,
    recipients: settings.recipients.join("\n"),
  });

  const save = useMutation({
    mutationFn: () => {
      const body: NotificationSettingsUpdate = {
        email_enabled: form.email_enabled,
        notify_recovery: form.notify_recovery,
        notify_degraded: form.notify_degraded,
        recipients: form.recipients
          .split(/[\s,;]+/)
          .map((email) => email.trim())
          .filter(Boolean),
      };
      return api<NotificationSettings>(`${base}/notifications`, { method: "PATCH", body });
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["notifications", base], updated);
      setForm((f) => ({ ...f, recipients: updated.recipients.join("\n") }));
    },
  });
  const test = useMutation({
    mutationFn: () => api<Delivery>(`${base}/notifications/test`, { method: "POST" }),
    onSuccess: () => {
      // The worker sends within ~10 s; refresh the list a little later.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: ["deliveries"] }), 12_000);
      void queryClient.invalidateQueries({ queryKey: ["deliveries"] });
    },
  });
  const current = save.data ?? settings;

  return (
    <Section title="Email alerts" description="An email when an endpoint goes down, and another when it's back.">
      {!current.email_configured && (
        <Notice tone="warn" className="mb-5">
          <p className="font-medium">Email sending isn&apos;t set up on the server yet.</p>
          <p className="mt-1 text-muted">
            Add GMAIL_ADDRESS and GMAIL_APP_PASSWORD to the API&apos;s .env (an app password from
            myaccount.google.com/apppasswords) and restart it. Until then, incidents are recorded but not emailed.
          </p>
        </Notice>
      )}
      <Panel>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
          className="grid gap-6 md:grid-cols-2"
        >
          <div className="grid content-start gap-4">
            <Check
              checked={form.email_enabled}
              disabled={!editable}
              onChange={(v) => setForm({ ...form, email_enabled: v })}
              label="Send email alerts"
              hint="Off: incidents are still recorded here."
            />
            <Check
              checked={form.notify_recovery}
              disabled={!editable || !form.email_enabled}
              onChange={(v) => setForm({ ...form, notify_recovery: v })}
              label="Also when it recovers"
            />
            <Check
              checked={form.notify_degraded}
              disabled={!editable || !form.email_enabled}
              onChange={(v) => setForm({ ...form, notify_degraded: v })}
              label="Also when it gets slow or flaky"
              hint="Can be noisy: an endpoint often has a slow moment."
            />
          </div>
          <Field
            label="Send to"
            hint={
              <>
                One address per line, up to 10. Leave empty to email the workspace&apos;s owners and admins.
                <span className="mt-1 block text-muted">Going to: {current.effective_recipients.join(", ") || "nobody yet"}</span>
              </>
            }
          >
            {(id) => (
              <TextArea
                id={id}
                rows={4}
                disabled={!editable}
                placeholder={current.effective_recipients.join("\n")}
                value={form.recipients}
                onChange={(e) => setForm({ ...form, recipients: e.target.value })}
              />
            )}
          </Field>
          {save.isError && (
            <Notice tone="error" className="md:col-span-2">
              {errorText(save.error)}
            </Notice>
          )}
          {save.isSuccess && (
            <Notice tone="ok" className="md:col-span-2">
              Saved.
            </Notice>
          )}
          {test.isSuccess && (
            <Notice tone="ok" className="md:col-span-2">
              Test email queued to {test.data.recipients.join(", ") || "nobody"}. It goes out within about 10 seconds; see
              the list below.
            </Notice>
          )}
          {test.isError && (
            <Notice tone="error" className="md:col-span-2">
              {errorText(test.error)}
            </Notice>
          )}
          {editable && (
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" variant="primary" busy={save.isPending}>
                Save alert settings
              </Button>
              <Button busy={test.isPending} onClick={() => test.mutate()}>
                Send a test email
              </Button>
            </div>
          )}
        </form>
      </Panel>
      <p className="mt-3 text-xs text-faint">
        At most {current.hourly_limit} alert emails an hour, so a flapping API can&apos;t flood your inbox, and{" "}
        {current.daily_limit} a day to stay inside Gmail&apos;s free limit.
      </p>
    </Section>
  );
}

function Deliveries() {
  const { base } = useWorkspace();
  const deliveries = useQuery({
    queryKey: ["deliveries", base],
    queryFn: () => api<Delivery[]>(`${base}/notifications/deliveries`, { query: { limit: 20 } }),
    refetchInterval: 30_000,
  });
  if (deliveries.isPending || deliveries.isError || deliveries.data.length === 0) return null;

  return (
    <Section title="Recent emails" description="Whether each alert went out.">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr>
              <th className={th}>Queued</th>
              <th className={th}>Alert</th>
              <th className={th}>To</th>
              <th className={th}>Result</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.data.map((d) => (
              <tr key={d.id} className={row}>
                <td className={cx(td, "whitespace-nowrap text-muted")}>{dateTime(d.created_at)}</td>
                <td className={td}>
                  <span className="text-faint">{KIND_TEXT[d.kind]}</span>
                  <span className="block max-w-[28rem] truncate">{d.subject}</span>
                </td>
                <td className={cx(td, "text-muted")}>{d.recipients.join(", ") || "Nobody"}</td>
                <td className={cx(td, d.status === "sent" ? "text-ok" : d.status === "pending" ? "text-muted" : "text-warn")}>
                  {STATUS_TEXT[d.status]}
                  {d.status === "pending" && d.attempts > 0 && ` (attempt ${d.attempts + 1})`}
                  {d.last_error && d.status !== "sent" && <span className="block text-xs text-muted">{d.last_error}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function WorkspaceName() {
  const { workspace, can } = useWorkspace();
  const queryClient = useQueryClient();
  const [name, setName] = useState(workspace.name);
  const save = useMutation({
    mutationFn: () => api<Workspace>(`/api/workspaces/${workspace.id}`, { method: "PATCH", body: { name } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["me"] }),
  });
  if (!can("admin")) return null;

  return (
    <Section title="Workspace">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
        className="flex max-w-xl flex-wrap items-end gap-3"
      >
        <Field label="Name" className="min-w-64 flex-1">
          {(id) => <Input id={id} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Button type="submit" busy={save.isPending}>
          Rename
        </Button>
      </form>
      {save.isError && <p className="mt-2 text-sm text-bad">{errorText(save.error)}</p>}
      {save.isSuccess && <p className="mt-2 text-sm text-ok">Renamed.</p>}
    </Section>
  );
}
