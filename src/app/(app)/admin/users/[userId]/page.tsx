"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ActivityList, AdminOnly, adminError, Avatar, DeleteUser, EditUserForm, OpenIn, ProjectActions, ProjectState, UserBadges, WorkspaceActions } from "@/components/admin";
import { Button, Card, Code, cx, Field, Input, Loading, Notice, PageHeader, Stat, tdFlush, thFlush } from "@/components/ui";
import { api } from "@/lib/api";
import { ago, dateTime, pct, plural } from "@/lib/format";
import type { AdminUser, AdminUserDetail, UserUpdate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export default function AdminUserPage() {
  return (
    <AdminOnly>
      <UserDetail />
    </AdminOnly>
  );
}

function UserDetail() {
  const { userId } = useParams<{ userId: string }>();
  const user = useQuery({
    queryKey: ["admin", "user", userId],
    queryFn: () => api<AdminUserDetail>(`/api/admin/users/${userId}`),
  });

  if (user.isPending) return <Loading label="Loading the account" />;
  if (user.isError)
    return (
      <>
        <PageHeader title="User" back={{ href: "/admin/users", label: "Users" }} />
        <Notice tone="error">{adminError(user.error)}</Notice>
      </>
    );
  const u = user.data;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/users", label: "Users" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <Avatar email={u.email} name={u.full_name} />
            {u.full_name || u.email}
            <UserBadges user={u} />
          </span>
        }
        description={
          <>
            {u.full_name && <>{u.email} · </>}
            Joined {u.created_at ? dateTime(u.created_at) : "—"} · last signed in {u.last_sign_in_at ? ago(u.last_sign_in_at) : "never"} · last
            opened NexPulse {u.last_seen_at ? ago(u.last_seen_at) : "never"}
          </>
        }
      />

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Workspaces" icon="overview" value={u.workspaces} />
        <Stat label="Projects" icon="projects" value={u.project_list.length} sub={`${u.projects} in workspaces they own`} />
        <Stat label="Endpoints" icon="monitors" value={u.endpoints} sub={`${u.monitored} monitored`} />
        <Stat
          label="Down now"
          icon="alert"
          value={u.project_list.reduce((n, p) => n + p.down, 0)}
          tone={u.project_list.some((p) => p.down) ? "text-bad" : undefined}
          sub="Endpoints failing checks"
        />
        <Stat label="Open incidents" icon="incidents" value={u.open_incidents} tone={u.open_incidents ? "text-bad" : undefined} />
      </dl>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 gap-5">
          <Card title="Projects" description="Everything in the workspaces they belong to." flush>
            {u.project_list.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No projects yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead>
                    <tr>
                      <th className={thFlush}>Project</th>
                      <th className={thFlush}>Health</th>
                      <th className={cx(thFlush, "text-right")}>Endpoints</th>
                      <th className={cx(thFlush, "text-right")}>Uptime 24h</th>
                      <th className={thFlush}>Created</th>
                      <th className={thFlush}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.project_list.map((p) => (
                      <tr key={p.id} className="border-t border-line-soft">
                        <td className={tdFlush}>
                          <OpenIn workspaceId={p.workspace_id} href={`/projects/${p.id}`}>
                            {p.name}
                          </OpenIn>
                          <span className="ml-2 text-xs text-faint capitalize">{p.environment}</span>
                          <Code className="mt-0.5 block truncate text-xs text-faint">{p.base_url}</Code>
                        </td>
                        <td className={tdFlush}>
                          <ProjectState project={p} />
                        </td>
                        <td className={cx(tdFlush, "text-right tabular-nums")}>
                          {p.endpoints}
                          <span className="block text-xs text-faint">{p.monitored} monitored</span>
                        </td>
                        <td className={cx(tdFlush, "text-right tabular-nums")}>{pct(p.uptime_24h)}</td>
                        <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>{ago(p.created_at)}</td>
                        <td className={cx(tdFlush, "text-right")}>
                          <ProjectActions project={p} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Workspaces" flush>
            <ul className="divide-y divide-line-soft">
              {u.workspace_list.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span>
                    <OpenIn workspaceId={w.id} href="/projects">
                      {w.name}
                    </OpenIn>
                    <span className="ml-2 text-xs text-faint capitalize">
                      {w.kind} · {w.role}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-xs text-muted">
                    <span>
                      {plural(w.members, "member")} · {plural(w.projects, "project")}
                      {w.open_incidents > 0 && <span className="text-bad"> · {plural(w.open_incidents, "open incident")}</span>}
                    </span>
                    <WorkspaceActions workspace={w} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="grid min-w-0 gap-5">
          <Manage user={u} />
          <Card title="Activity" flush>
            <ActivityList items={u.activity} empty="No activity recorded for this account yet." />
          </Card>
        </div>
      </div>
    </>
  );
}

function Manage({ user }: { user: AdminUserDetail }) {
  const { me } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const self = me.id === user.id;
  const [password, setPassword] = useState("");
  const update = useMutation({
    mutationFn: (body: UserUpdate) => api<AdminUser>(`/api/admin/users/${user.id}`, { method: "PATCH", body }),
    onSuccess: () => {
      setPassword("");
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });
  const last = update.variables;

  return (
    <Card title="Manage account" description={self ? "This is you: you can't disable yourself or remove your own admin access." : undefined}>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          {user.disabled ? (
            <Button busy={update.isPending && last?.disabled === false} onClick={() => update.mutate({ disabled: false })}>
              Enable account
            </Button>
          ) : (
            <Button variant="danger" disabled={self} busy={update.isPending && last?.disabled === true} onClick={() => update.mutate({ disabled: true })}>
              Disable account
            </Button>
          )}
          {user.is_admin ? (
            <Button disabled={self} busy={update.isPending && last?.is_admin === false} onClick={() => update.mutate({ is_admin: false })}>
              Remove admin
            </Button>
          ) : (
            <Button busy={update.isPending && last?.is_admin === true} onClick={() => update.mutate({ is_admin: true })}>
              Make admin
            </Button>
          )}
        </div>
        <p className="text-xs text-faint">
          A disabled account can&apos;t sign in. Someone already signed in is stopped when their session renews (within an hour).
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            update.mutate({ password });
          }}
          className="mt-2 flex flex-wrap items-end gap-2 border-t border-line-soft pt-4"
        >
          <Field label="Set a new password" className="min-w-48 flex-1">
            {(id) => (
              <Input id={id} type="text" minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </Field>
          <Button type="submit" disabled={password.length < 8} busy={update.isPending && last?.password !== undefined}>
            Set password
          </Button>
        </form>
        {update.isError && <Notice tone="error">{adminError(update.error)}</Notice>}
        {update.isSuccess && <Notice tone="ok">Saved.</Notice>}
        <div className="mt-2 border-t border-line-soft pt-4">
          <h3 className="mb-3 text-sm font-medium">Details</h3>
          <EditUserForm key={`${user.full_name}-${user.email}`} user={user} />
        </div>
        <div className="mt-2 border-t border-line-soft pt-4">
          <h3 className="text-sm font-medium text-bad">Danger zone</h3>
          <p className="mt-1 mb-3 text-xs text-faint">
            {self ? "You can't delete your own account." : "Deletes the account and the workspaces only this person uses."}
          </p>
          <DeleteUser user={user} disabled={self} onDeleted={() => router.replace("/admin/users")} />
        </div>
      </div>
    </Card>
  );
}
