"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminOnly, adminError, Avatar, ConfirmDelete, CreateUserForm, RowActions, UserBadges } from "@/components/admin";
import { Button, Card, cx, Empty, Icon, Loading, Notice, PageHeader, Pager, Segmented, tdFlush, thFlush } from "@/components/ui";
import { api } from "@/lib/api";
import { ago, plural } from "@/lib/format";
import type { AdminUser, Page } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const PAGE_SIZE = 25;
type Show = "all" | "admins" | "disabled" | "unconfirmed";
const SHOWS: Show[] = ["all", "admins", "disabled", "unconfirmed"];

export default function AdminUsersPage() {
  return (
    <AdminOnly>
      <Users />
    </AdminOnly>
  );
}

function Users() {
  const { me } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const show = (SHOWS.find((s) => s === params.get("show")) ?? "all") as Show;
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(params.get("new") === "1");
  const [created, setCreated] = useState<AdminUser | null>(null);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    next.delete("new");
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    setPage(1);
    router.replace(`/admin/users${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  useEffect(() => {
    if (text.trim() === q) return;
    const timer = setTimeout(() => setParam("q", text.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const users = useQuery({
    queryKey: ["admin", "users", show, q, page],
    queryFn: () => api<Page<AdminUser>>("/api/admin/users", { query: { show, q: q || undefined, page, page_size: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account, newest first, with what they monitor. Open one to manage it."
        actions={
          <Button variant={adding ? "quiet" : "primary"} onClick={() => setAdding((a) => !a)}>
            {adding ? "Close" : (
              <>
                <Icon name="plus" className="size-4" /> Add user
              </>
            )}
          </Button>
        }
      />

      {adding && (
        <Card title="New user" description="The account is confirmed straight away, so they can sign in at once." className="mb-5">
          <CreateUserForm
            onDone={(user) => {
              setCreated(user);
              setAdding(false);
            }}
          />
        </Card>
      )}
      {created && (
        <Notice tone="ok" className="mb-5">
          Created <Link href={`/admin/users/${created.id}`} className="font-medium text-ice hover:underline">{created.email}</Link>. They
          can sign in now with the password you set.
        </Notice>
      )}

      <Card flush>
        <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-5 py-3">
          <div className="relative w-full max-w-xs">
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              aria-label="Search by email or name"
              placeholder="Search by email or name"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="h-8 w-full rounded-md bg-deep pr-3 pl-8 text-sm ring-1 ring-inset ring-line placeholder:text-faint focus:ring-2 focus:ring-ice focus:outline-none"
            />
          </div>
          <Segmented
            label="Show"
            value={show}
            onChange={(v) => setParam("show", v)}
            options={[
              { id: "all", label: "Everyone" },
              { id: "admins", label: "Admins" },
              { id: "disabled", label: "Disabled", tone: "text-bad" },
              { id: "unconfirmed", label: "Unconfirmed", tone: "text-warn" },
            ]}
          />
          {users.data && <span className="ml-auto text-xs text-faint">{plural(users.data.total, "user")}</span>}
        </div>

        {users.isPending ? (
          <Loading />
        ) : users.isError ? (
          <div className="p-5">
            <Notice tone="error">{adminError(users.error)}</Notice>
          </div>
        ) : users.data.total === 0 ? (
          <div className="p-5">
            <Empty title={q || show !== "all" ? "No users match" : "No users yet"}>{q || show !== "all" ? "Try another filter." : undefined}</Empty>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-sm">
                <thead>
                  <tr>
                    <th className={thFlush}>User</th>
                    <th className={thFlush}>Joined</th>
                    <th className={thFlush}>Last active</th>
                    <th className={cx(thFlush, "text-right")}>Workspaces</th>
                    <th className={cx(thFlush, "text-right")}>Projects</th>
                    <th className={cx(thFlush, "text-right")}>Endpoints</th>
                    <th className={cx(thFlush, "text-right")}>Open incidents</th>
                    <th className={thFlush}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.data.items.map((u) => (
                    <tr key={u.id} className={cx("border-t border-line-soft hover:bg-raised/40", u.disabled && "opacity-70")}>
                      <td className={tdFlush}>
                        <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3">
                          <Avatar email={u.email} name={u.full_name} />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-medium hover:text-ice">{u.full_name || u.email}</span>
                              <UserBadges user={u} />
                            </span>
                            {u.full_name && <span className="block truncate text-xs text-faint">{u.email}</span>}
                          </span>
                        </Link>
                      </td>
                      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>{u.created_at ? ago(u.created_at) : "—"}</td>
                      <td className={cx(tdFlush, "whitespace-nowrap text-muted")}>
                        {u.last_seen_at ? ago(u.last_seen_at) : <span className="text-faint">Never opened</span>}
                      </td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>{u.workspaces}</td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>{u.projects}</td>
                      <td className={cx(tdFlush, "text-right tabular-nums")}>
                        {u.endpoints}
                        <span className="block text-xs text-faint">{u.monitored} monitored</span>
                      </td>
                      <td className={cx(tdFlush, "text-right tabular-nums", u.open_incidents ? "font-medium text-bad" : "text-faint")}>
                        {u.open_incidents}
                      </td>
                      <td className={cx(tdFlush, "text-right")}>
                        <UserRowActions user={u} self={u.id === me.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {users.data.total > PAGE_SIZE && (
              <div className="border-t border-line-soft px-5 py-3">
                <Pager page={page} pageSize={PAGE_SIZE} total={users.data.total} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}

function UserRowActions({ user, self }: { user: AdminUser; self: boolean }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const email = user.email ?? user.id;
  return (
    <>
      <RowActions label={email} onEdit={() => router.push(`/admin/users/${user.id}`)} onDelete={self ? undefined : () => setDeleting(true)} />
      <ConfirmDelete
        open={deleting}
        onClose={() => setDeleting(false)}
        what="account"
        name={email}
        url={`/api/admin/users/${user.id}`}
        consequences={
          <>
            Deletes the sign-in for <span className="font-medium text-text">{email}</span> and the workspaces only they use, with their {user.projects}{" "}
            project{user.projects === 1 ? "" : "s"}. If another person uses a workspace they own, delete that workspace first.
          </>
        }
      />
    </>
  );
}
