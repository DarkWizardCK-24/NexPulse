"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ActivityList, AdminOnly, adminError, Avatar, UserBadges } from "@/components/admin";
import { Distribution } from "@/components/charts";
import { Card, CardLink, cx, LinkButton, Loading, Notice, PageHeader, Stat } from "@/components/ui";
import { api } from "@/lib/api";
import { ago, plural } from "@/lib/format";
import type { AdminOverview } from "@/lib/types";

export default function AdminOverviewPage() {
  return (
    <AdminOnly>
      <Overview />
    </AdminOnly>
  );
}

function Overview() {
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: () => api<AdminOverview>("/api/admin/overview"),
    refetchInterval: 60_000,
  });

  return (
    <>
      <PageHeader
        title="Admin overview"
        description="Everyone using NexPulse, what they monitor, and what changed recently."
        actions={
          <>
            <LinkButton href="/admin/activity">Activity log</LinkButton>
            <LinkButton href="/admin/users?new=1" variant="primary">
              Add user
            </LinkButton>
          </>
        }
      />
      {overview.isPending ? (
        <Loading label="Counting users and projects" />
      ) : overview.isError ? (
        <Notice tone="error">{adminError(overview.error)}</Notice>
      ) : (
        <Body o={overview.data} />
      )}
    </>
  );
}

function Body({ o }: { o: AdminOverview }) {
  const m = o.monitors;
  return (
    <div className="grid gap-5">
      {!o.user_management && (
        <Notice tone="warn">
          <p className="font-medium">User management is read-only.</p>
          <p className="mt-1 text-muted">
            Add SUPABASE_SERVICE_ROLE_KEY to the API&apos;s settings to list every account and to create, disable or promote
            users. Until then only people who have opened NexPulse are shown.
          </p>
        </Notice>
      )}

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Users" icon="users" value={o.users} sub={`${o.new_users_7d} new this week · ${o.admins} ${o.admins === 1 ? "admin" : "admins"}`}>
          <SignupBars days={o.signups_14d} />
        </Stat>
        <Stat label="Active · 7 days" icon="bolt" value={o.active_users_7d} sub={o.users ? `${Math.round((o.active_users_7d / o.users) * 100)}% of users opened NexPulse` : "Nobody yet"} />
        <Stat label="Projects" icon="projects" value={o.projects} sub={`${o.endpoints} endpoints · ${o.monitored} monitored · ${plural(o.workspaces, "workspace")}`} />
        <Stat
          label="Open incidents"
          icon="incidents"
          value={o.open_incidents}
          tone={o.open_incidents ? "text-bad" : undefined}
          sub={o.disabled_users ? `${plural(o.disabled_users, "disabled account")}` : "Across every workspace"}
        >
          <Distribution
            slices={[
              { key: "up", label: "up", count: m.operational, color: "bg-ok" },
              { key: "deg", label: "slow", count: m.degraded, color: "bg-warn" },
              { key: "down", label: "down", count: m.down, color: "bg-bad" },
              { key: "wait", label: "waiting", count: m.unknown, color: "bg-idle" },
              { key: "paused", label: "paused", count: m.paused, color: "bg-line" },
            ]}
          />
        </Stat>
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.15fr]">
        <Card title="Newest users" actions={<CardLink href="/admin/users">All users</CardLink>} flush>
          {o.recent_users.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">No users yet.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {o.recent_users.map((u) => (
                <li key={u.id}>
                  <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-raised/50">
                    <Avatar email={u.email} name={u.full_name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="truncate font-medium">{u.full_name || u.email}</span>
                        <UserBadges user={u} />
                      </p>
                      <p className="truncate text-xs text-faint">
                        {u.full_name ? `${u.email} · ` : ""}joined {u.created_at ? ago(u.created_at) : "recently"}
                      </p>
                    </div>
                    <span className="text-right text-xs text-muted">
                      {plural(u.projects, "project")}
                      <span className="block text-faint">{u.last_seen_at ? `seen ${ago(u.last_seen_at)}` : "never opened"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent activity" actions={<CardLink href="/admin/activity">Activity log</CardLink>} flush>
          <ActivityList items={o.recent_activity} />
        </Card>
      </div>
    </div>
  );
}

/** Sign-ups per day over the last 14 days, as small bars (with a text version for screen readers). */
function SignupBars({ days }: { days: AdminOverview["signups_14d"] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <figure>
      <div aria-hidden className="flex h-8 items-end gap-[3px]">
        {days.map((d) => (
          <span
            key={d.day}
            title={`${new Date(d.day).toLocaleDateString(undefined, { month: "short", day: "numeric" })}: ${plural(d.count, "sign-up")}`}
            className={cx("flex-1 rounded-[2px]", d.count ? "bg-ice" : "bg-line")}
            style={{ height: `${d.count ? Math.max(18, (d.count / max) * 100) : 12}%` }}
          />
        ))}
      </div>
      <figcaption className="sr-only">
        Sign-ups in the last 14 days: {days.map((d) => `${d.day} ${d.count}`).join(", ")}
      </figcaption>
    </figure>
  );
}
