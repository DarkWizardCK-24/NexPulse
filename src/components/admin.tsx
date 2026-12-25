"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button, Check, cx, Field, Input, Notice, StatusPill } from "@/components/ui";
import { ApiError, api, errorText } from "@/lib/api";
import { ago } from "@/lib/format";
import type { Activity, AdminProject, AdminUser, UserCreate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

/** Admin pages render only for platform admins (the API enforces it as well). */
export function AdminOnly({ children }: { children: React.ReactNode }) {
  const { me } = useWorkspace();
  if (!me.is_platform_admin) {
    return (
      <Notice tone="warn">
        <p className="font-medium">Admins only</p>
        <p className="mt-1 text-muted">This part of NexPulse is for platform administrators.</p>
      </Notice>
    );
  }
  return <>{children}</>;
}

export function adminError(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) return "Only NexPulse admins can see this.";
  return errorText(error);
}

const BADGE = "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset";

export function UserBadges({ user }: { user: Pick<AdminUser, "is_admin" | "disabled" | "confirmed"> }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {user.is_admin && <span className={cx(BADGE, "bg-ice/12 text-ice ring-ice/30")}>Admin</span>}
      {user.disabled && <span className={cx(BADGE, "bg-bad/12 text-bad ring-bad/30")}>Disabled</span>}
      {!user.confirmed && <span className={cx(BADGE, "bg-warn/12 text-warn ring-warn/30")}>Unconfirmed</span>}
    </span>
  );
}

export function Avatar({ email, name }: { email: string | null; name?: string | null }) {
  const letter = (name || email || "?").slice(0, 1);
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-raised text-xs font-semibold text-ice uppercase ring-1 ring-line">
      {letter}
    </span>
  );
}

export function ProjectState({ project }: { project: AdminProject }) {
  if (project.status === "not_monitored") return <span className="text-xs text-faint">Not monitored</span>;
  return (
    <StatusPill status={project.status}>
      {project.down ? `${project.down} down` : project.degraded ? `${project.degraded} slow` : undefined}
    </StatusPill>
  );
}

// What each audit-log action means, in words.
const ACTIONS: Record<string, { label: string; tone: string }> = {
  "user.joined": { label: "Joined", tone: "bg-ok" },
  "user.created": { label: "Account created", tone: "bg-ok" },
  "user.disabled": { label: "Disabled", tone: "bg-bad" },
  "user.enabled": { label: "Enabled", tone: "bg-ok" },
  "user.password_reset": { label: "Password set", tone: "bg-warn" },
  "user.renamed": { label: "Renamed", tone: "bg-idle" },
  "admin.granted": { label: "Made admin", tone: "bg-ice" },
  "admin.revoked": { label: "Admin removed", tone: "bg-warn" },
  "admin.seeded": { label: "Admin seeded", tone: "bg-ice" },
  "project.created": { label: "Project created", tone: "bg-ice" },
  "project.deleted": { label: "Project deleted", tone: "bg-bad" },
  "endpoints.imported": { label: "Endpoints imported", tone: "bg-ice" },
  "notifications.gmail_set": { label: "Gmail connected", tone: "bg-ok" },
  "notifications.gmail_removed": { label: "Gmail removed", tone: "bg-warn" },
  "notifications.brevo_set": { label: "Brevo connected", tone: "bg-ok" },
  "notifications.sender_removed": { label: "Sender removed", tone: "bg-warn" },
};

export const ACTION_GROUPS = [
  { id: "all", label: "Everything" },
  { id: "user", label: "Users" },
  { id: "admin", label: "Admins" },
  { id: "project", label: "Projects" },
  { id: "endpoints", label: "Imports" },
  { id: "notifications", label: "Email" },
] as const;

export function actionLabel(action: string): string {
  return ACTIONS[action]?.label ?? action;
}

export function ActivityList({ items, empty = "Nothing has happened yet." }: { items: Activity[]; empty?: string }) {
  if (items.length === 0) return <p className="px-5 py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <ol className="divide-y divide-line-soft">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3 px-5 py-3 text-sm">
          <span aria-hidden className={cx("mt-1.5 size-2 shrink-0 rounded-full", ACTIONS[a.action]?.tone ?? "bg-idle")} />
          <div className="min-w-0 flex-1">
            <p className="text-text">
              <span className="font-medium">{actionLabel(a.action)}</span>
              {a.summary && <span className="text-muted"> · {a.summary}</span>}
            </p>
            <p className="mt-0.5 text-xs text-faint">
              {a.actor_id ? (
                <Link href={`/admin/users/${a.actor_id}`} className="hover:text-ice">
                  {a.actor_email ?? "A user"}
                </Link>
              ) : (
                "NexPulse"
              )}{" "}
              · <time dateTime={a.occurred_at} title={new Date(a.occurred_at).toLocaleString()}>{ago(a.occurred_at)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Create a user: their account is confirmed straight away, so they can sign in at once. */
export function CreateUserForm({ onDone }: { onDone: (user: AdminUser) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<UserCreate>({ email: "", password: "", full_name: "", is_admin: false });
  const create = useMutation({
    mutationFn: () =>
      api<AdminUser>("/api/admin/users", { method: "POST", body: { ...form, full_name: form.full_name?.trim() || null } }),
    onSuccess: (user) => {
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      setForm({ email: "", password: "", full_name: "", is_admin: false });
      onDone(user);
    },
  });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate();
      }}
      className="grid items-start gap-4 md:grid-cols-2"
    >
      <Field label="Email">
        {(id) => (
          <Input id={id} type="email" required autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        )}
      </Field>
      <Field label="Name" hint="Optional">
        {(id) => <Input id={id} maxLength={80} value={form.full_name ?? ""} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />}
      </Field>
      <Field label="Password" hint="At least 8 characters. Share it with them privately; they can change it later.">
        {(id) => (
          <Input
            id={id}
            type="text"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        )}
      </Field>
      <div className="self-center">
        <Check
          checked={form.is_admin ?? false}
          onChange={(v) => setForm({ ...form, is_admin: v })}
          label="Platform admin"
          hint="Can open this admin area and manage users."
        />
      </div>
      {create.isError && (
        <Notice tone="error" className="md:col-span-2">
          {adminError(create.error)}
        </Notice>
      )}
      <div className="md:col-span-2">
        <Button type="submit" variant="primary" busy={create.isPending}>
          Create user
        </Button>
      </div>
    </form>
  );
}
