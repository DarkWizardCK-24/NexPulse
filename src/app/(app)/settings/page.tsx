"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Check, cx, Field, Icon, Input, Loading, Notice, PageHeader, Panel, row, Section, td, TextArea, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, dateTime } from "@/lib/format";
import type { Delivery, GmailSender, NotificationSettings, NotificationSettingsUpdate, Workspace } from "@/lib/types";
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
        <>
          <EmailAlerts settings={settings.data} />
          <GmailSenderSection settings={settings.data} />
        </>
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
          <p className="font-medium">No email sender yet.</p>
          <p className="mt-1 text-muted">
            Connect a Gmail account under <a href="#gmail-sender" className="text-ice hover:underline">Send from your Gmail</a>{" "}
            below. Until then, incidents are recorded but not emailed.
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

function GmailSenderSection({ settings }: { settings: NotificationSettings }) {
  const { base, can } = useWorkspace();
  const queryClient = useQueryClient();
  const editable = can("admin");
  const [form, setForm] = useState<GmailSender>({ address: settings.gmail_address ?? "", app_password: "" });
  const [editing, setEditing] = useState(!settings.gmail_address);

  const onSaved = (updated: NotificationSettings) => {
    queryClient.setQueryData(["notifications", base], updated);
    setForm({ address: updated.gmail_address ?? "", app_password: "" });
    setEditing(!updated.gmail_address);
  };
  const save = useMutation({
    mutationFn: () => api<NotificationSettings>(`${base}/notifications/gmail`, { method: "PUT", body: form }),
    onSuccess: onSaved,
  });
  const remove = useMutation({
    mutationFn: () => api<NotificationSettings>(`${base}/notifications/gmail`, { method: "DELETE" }),
    onSuccess: onSaved,
  });

  const letters = form.app_password.replace(/\s/g, "").length;

  return (
    <Section
      title="Send from your Gmail"
      description="Alerts are sent from a Gmail account you connect here, using an app password (not your normal password)."
    >
      <div id="gmail-sender" className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Panel>
          {settings.gmail_address && !editing ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-ok/12 text-ok ring-1 ring-ok/30">
                  <Icon name="mail" className="size-5" />
                </span>
                <div>
                  <p className="font-medium">{settings.gmail_address}</p>
                  <p className="text-sm text-muted">
                    Connected{settings.gmail_updated_at ? ` ${ago(settings.gmail_updated_at)}` : ""}. Alerts for this workspace
                    are sent from this account.
                  </p>
                </div>
              </div>
              {editable && (
                <div className="flex gap-2">
                  <Button onClick={() => setEditing(true)}>Change</Button>
                  <Button variant="danger" busy={remove.isPending} onClick={() => remove.mutate()}>
                    Disconnect
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                save.mutate();
              }}
              className="grid gap-4"
            >
              <Field label="Gmail address">
                {(id) => (
                  <Input
                    id={id}
                    type="email"
                    required
                    disabled={!editable}
                    placeholder="alerts@gmail.com"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                )}
              </Field>
              <Field label="App password" hint={`16 letters, spaces are fine. ${letters}/16 entered.`}>
                {(id) => (
                  <Input
                    id={id}
                    code
                    required
                    disabled={!editable}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="abcd efgh ijkl mnop"
                    value={form.app_password}
                    onChange={(e) => setForm({ ...form, app_password: e.target.value })}
                  />
                )}
              </Field>
              {save.isError && <Notice tone="error">{errorText(save.error)}</Notice>}
              {remove.isError && <Notice tone="error">{errorText(remove.error)}</Notice>}
              {editable ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="primary" busy={save.isPending} disabled={letters !== 16 || !form.address}>
                    {save.isPending ? "Checking with Gmail…" : "Check and connect"}
                  </Button>
                  {settings.gmail_address && <Button onClick={() => setEditing(false)}>Cancel</Button>}
                </div>
              ) : (
                <p className="text-sm text-muted">Only workspace owners and admins can connect an account.</p>
              )}
              <p className="text-xs text-faint">
                NexPulse signs in to Gmail once to check the password, then stores it encrypted. It is never shown again.
              </p>
            </form>
          )}
          {save.isSuccess && !editing && (
            <Notice tone="ok" className="mt-4">
              Connected. Send a test email above to see it arrive.
            </Notice>
          )}
        </Panel>
        <Panel className="text-sm">
          <p className="font-medium">How to get an app password</p>
          <ol className="mt-3 grid list-decimal gap-2 pl-5 text-muted">
            <li>
              Turn on <span className="text-text">2-Step Verification</span> for the Google account (Google account, Security).
            </li>
            <li>
              Open{" "}
              <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="text-ice hover:underline">
                myaccount.google.com/apppasswords
              </a>
              , name it &ldquo;NexPulse&rdquo; and create it.
            </li>
            <li>Copy the 16 letters Google shows and paste them here.</li>
          </ol>
          <p className="mt-3 text-xs text-faint">Gmail sends up to about 500 emails a day per account.</p>
        </Panel>
      </div>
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
