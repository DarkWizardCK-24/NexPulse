"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Check, cx, Dialog, Field, Icon, Input, Notice, Select, StatusPill } from "@/components/ui";
import { ApiError, api, errorText } from "@/lib/api";
import { ago } from "@/lib/format";
import { ENVIRONMENTS } from "@/lib/options";
import type { Activity, AdminProject, AdminProjectUpdate, AdminUser, AdminUserDetail, AdminWorkspace, Deleted, Environment, UserCreate, UserUpdate } from "@/lib/types";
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
  "user.email_changed": { label: "Email changed", tone: "bg-warn" },
  "user.deleted": { label: "Account deleted", tone: "bg-bad" },
  "admin.granted": { label: "Made admin", tone: "bg-ice" },
  "admin.revoked": { label: "Admin removed", tone: "bg-warn" },
  "admin.seeded": { label: "Admin seeded", tone: "bg-ice" },
  "project.created": { label: "Project created", tone: "bg-ice" },
  "project.updated": { label: "Project edited", tone: "bg-idle" },
  "project.deleted": { label: "Project deleted", tone: "bg-bad" },
  "workspace.renamed": { label: "Workspace renamed", tone: "bg-idle" },
  "workspace.deleted": { label: "Workspace deleted", tone: "bg-bad" },
  "endpoint.updated": { label: "Endpoint edited", tone: "bg-idle" },
  "endpoint.deleted": { label: "Endpoint deleted", tone: "bg-bad" },
  "monitor.updated": { label: "Monitor changed", tone: "bg-idle" },
  "monitor.deleted": { label: "Monitor deleted", tone: "bg-bad" },
  "incident.deleted": { label: "Incident deleted", tone: "bg-bad" },
  "credential.created": { label: "Credential added", tone: "bg-ice" },
  "credential.replaced": { label: "Credential replaced", tone: "bg-warn" },
  "credential.deleted": { label: "Credential deleted", tone: "bg-bad" },
  "notifications.updated": { label: "Alert settings changed", tone: "bg-idle" },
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
  { id: "workspace", label: "Workspaces" },
  { id: "endpoint", label: "Endpoints" },
  { id: "endpoints", label: "Imports" },
  { id: "monitor", label: "Monitors" },
  { id: "incident", label: "Incidents" },
  { id: "credential", label: "Credentials" },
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

// --- Edit and delete -------------------------------------------------------------------------

/** Small icon buttons for a table row. */
export function RowActions({ label, onEdit, onDelete }: { label: string; onEdit?: () => void; onDelete?: () => void }) {
  const base = "grid size-8 place-items-center rounded-md text-faint transition-colors";
  return (
    <span className="inline-flex gap-1">
      {onEdit && (
        <button type="button" aria-label={`Edit ${label}`} title="Edit" onClick={onEdit} className={cx(base, "hover:bg-raised hover:text-ice")}>
          <Icon name="edit" className="size-4" />
        </button>
      )}
      {onDelete && (
        <button type="button" aria-label={`Delete ${label}`} title="Delete" onClick={onDelete} className={cx(base, "hover:bg-bad/10 hover:text-bad")}>
          <Icon name="trash" className="size-4" />
        </button>
      )}
    </span>
  );
}

/** Lists that may show something that was just edited or deleted. Not the detail queries: theirs would answer 404. */
const LISTS = ["admin", "dashboard", "me", "workspace", "monitors", "incidents", "endpoints", "report"];

/** Opens a page inside any workspace (platform admins only). */
export function OpenIn({ workspaceId, href, children }: { workspaceId: string; href: string; children: React.ReactNode }) {
  const { select } = useWorkspace();
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-left font-medium hover:text-ice"
      onClick={() => {
        select(workspaceId);
        router.push(href);
      }}
    >
      {children}
    </button>
  );
}

/** A delete that can't be undone. For the big ones the name must be typed to confirm. */
export function ConfirmDelete({
  open,
  onClose,
  what,
  name,
  consequences,
  url,
  run,
  typeName = true,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  what: string;
  name: string;
  consequences: React.ReactNode;
  /** What to send DELETE to... */
  url?: string;
  /** ...or how to delete, when it isn't a plain DELETE. */
  run?: () => Promise<unknown>;
  typeName?: boolean;
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState("");
  const remove = useMutation({
    mutationFn: () => (run ? run() : api<Deleted | void>(url!, { method: "DELETE" })),
    onSuccess: () => {
      for (const key of LISTS) void queryClient.invalidateQueries({ queryKey: [key] });
      setTyped("");
      onClose();
      onDeleted?.();
    },
  });
  const close = () => {
    setTyped("");
    remove.reset();
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={`Delete ${what}?`}
      description="This can't be undone."
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant="danger" disabled={typeName && typed.trim() !== name} busy={remove.isPending} onClick={() => remove.mutate()}>
            Delete {what}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 text-sm">
        <div className="rounded-lg border border-bad/30 bg-bad/5 p-3 text-muted">{consequences}</div>
        {typeName && (
          <Field label={`Type ${name} to confirm`}>
            {(id) => <Input id={id} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} />}
          </Field>
        )}
        {remove.isError && <Notice tone="error">{adminError(remove.error)}</Notice>}
      </div>
    </Dialog>
  );
}

type EditableProject = Pick<AdminProject, "id" | "name" | "environment" | "base_url" | "endpoints"> & { owner_email?: string | null };

/** Edit and delete buttons for a project, with their dialogs. `url` is the project's API address; by default the admin
 *  one, which reaches any project. */
export function ProjectActions({
  project,
  url = `/api/admin/projects/${project.id}`,
  canEdit = true,
  canDelete = true,
}: {
  project: EditableProject;
  url?: string;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<{ name: string; environment: Environment; base_url: string }>({
    name: project.name,
    environment: project.environment as Environment,
    base_url: project.base_url,
  });
  const save = useMutation({
    mutationFn: (body: AdminProjectUpdate) => api<unknown>(url, { method: "PATCH", body }),
    onSuccess: () => {
      for (const key of [...LISTS, "project"]) void queryClient.invalidateQueries({ queryKey: [key] });
      setEditing(false);
    },
  });
  const changes: AdminProjectUpdate = {};
  if (form.name.trim() !== project.name) changes.name = form.name.trim();
  if (form.environment !== project.environment) changes.environment = form.environment;
  if (form.base_url.trim() !== project.base_url) changes.base_url = form.base_url.trim();

  return (
    <>
      <RowActions
        label={project.name}
        onEdit={
          canEdit
            ? () => {
                setForm({ name: project.name, environment: project.environment as Environment, base_url: project.base_url });
                save.reset();
                setEditing(true);
              }
            : undefined
        }
        onDelete={canDelete ? () => setDeleting(true) : undefined}
      />
      <Dialog
        open={editing}
        onClose={() => setEditing(false)}
        title={`Edit ${project.name}`}
        description={project.owner_email ? `Owned by ${project.owner_email}. The change is recorded in the activity log.` : undefined}
        footer={
          <>
            <Button onClick={() => setEditing(false)}>Cancel</Button>
            <Button variant="primary" form={`edit-${project.id}`} type="submit" disabled={Object.keys(changes).length === 0 || !form.name.trim()} busy={save.isPending}>
              Save changes
            </Button>
          </>
        }
      >
        <form
          id={`edit-${project.id}`}
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(changes);
          }}
        >
          <Field label="Name">{(id) => <Input id={id} required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
          <Field label="Environment">
            {(id) => (
              <Select id={id} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value as Environment })}>
                {ENVIRONMENTS.map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Base URL" hint="Every endpoint path is added to this.">
            {(id) => <Input id={id} code required value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} />}
          </Field>
          {save.isError && <Notice tone="error">{adminError(save.error)}</Notice>}
        </form>
      </Dialog>
      <ConfirmDelete
        open={deleting}
        onClose={() => setDeleting(false)}
        what="project"
        name={project.name}
        url={url}
        consequences={
          <>
            Deletes <span className="font-medium text-text">{project.name}</span>
            {project.owner_email && <> (owned by {project.owner_email})</>} with its {project.endpoints} endpoints, their monitors, check history and
            incidents.
          </>
        }
      />
    </>
  );
}

/** Rename and delete buttons for any workspace, with their dialogs. */
export function WorkspaceActions({ workspace }: { workspace: AdminWorkspace }) {
  const queryClient = useQueryClient();
  const { me, workspace: current, select } = useWorkspace();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(workspace.name);
  const rename = useMutation({
    mutationFn: () => api<AdminWorkspace>(`/api/admin/workspaces/${workspace.id}`, { method: "PATCH", body: { name: name.trim() } }),
    onSuccess: () => {
      for (const key of LISTS) void queryClient.invalidateQueries({ queryKey: [key] });
      setRenaming(false);
    },
  });
  return (
    <>
      <RowActions
        label={workspace.name}
        onEdit={() => {
          setName(workspace.name);
          rename.reset();
          setRenaming(true);
        }}
        onDelete={() => setDeleting(true)}
      />
      <Dialog
        open={renaming}
        onClose={() => setRenaming(false)}
        title="Rename workspace"
        footer={
          <>
            <Button onClick={() => setRenaming(false)}>Cancel</Button>
            <Button variant="primary" disabled={!name.trim() || name.trim() === workspace.name} busy={rename.isPending} onClick={() => rename.mutate()}>
              Save
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field label="Name">{(id) => <Input id={id} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          {rename.isError && <Notice tone="error">{adminError(rename.error)}</Notice>}
        </div>
      </Dialog>
      <ConfirmDelete
        open={deleting}
        onClose={() => setDeleting(false)}
        what="workspace"
        name={workspace.name}
        url={`/api/admin/workspaces/${workspace.id}`}
        onDeleted={() => {
          if (current.id === workspace.id) select(me.personal_workspace_id);
        }}
        consequences={
          <>
            Deletes <span className="font-medium text-text">{workspace.name}</span>
            {workspace.owner_email && <> (owned by {workspace.owner_email})</>} for all {workspace.members} member
            {workspace.members === 1 ? "" : "s"}, with its {workspace.projects} project{workspace.projects === 1 ? "" : "s"}, every endpoint, monitor,
            incident and alert setting in it.
            {workspace.kind === "personal" && " A personal workspace is created again, empty, the next time its owner signs in."}
          </>
        }
      />
    </>
  );
}

/** Change an account's name and email. */
export function EditUserForm({ user }: { user: AdminUserDetail }) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(user.full_name ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const save = useMutation({
    mutationFn: (body: UserUpdate) => api<AdminUser>(`/api/admin/users/${user.id}`, { method: "PATCH", body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });
  const body: UserUpdate = {};
  if (fullName.trim() !== (user.full_name ?? "")) body.full_name = fullName.trim();
  if (email.trim().toLowerCase() !== (user.email ?? "").toLowerCase()) body.email = email.trim();
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(body);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name">{(id) => <Input id={id} maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />}</Field>
        <Field label="Email" hint="Changed straight away, no confirmation email.">
          {(id) => <Input id={id} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      </div>
      <div>
        <Button type="submit" disabled={Object.keys(body).length === 0} busy={save.isPending}>
          Save details
        </Button>
      </div>
      {save.isError && <Notice tone="error">{adminError(save.error)}</Notice>}
      {save.isSuccess && Object.keys(body).length === 0 && <Notice tone="ok">Details saved.</Notice>}
    </form>
  );
}

/** Delete an account, after typing its email. */
export function DeleteUser({ user, disabled, onDeleted }: { user: Pick<AdminUser, "id" | "email" | "workspaces" | "projects">; disabled?: boolean; onDeleted?: () => void }) {
  const [open, setOpen] = useState(false);
  const email = user.email ?? user.id;
  return (
    <>
      <Button variant="danger" disabled={disabled} onClick={() => setOpen(true)}>
        <Icon name="trash" className="size-4" />
        Delete account
      </Button>
      <ConfirmDelete
        open={open}
        onClose={() => setOpen(false)}
        what="account"
        name={email}
        url={`/api/admin/users/${user.id}`}
        onDeleted={onDeleted}
        consequences={
          <>
            Deletes the sign-in for <span className="font-medium text-text">{email}</span> and the workspaces only they use, with their{" "}
            {user.projects} project{user.projects === 1 ? "" : "s"}. If another person uses a workspace they own, delete that workspace first.
          </>
        }
      />
    </>
  );
}
