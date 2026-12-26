"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { Loading } from "@/components/ui";
import { ApiError, api } from "./api";
import type { Me, Role, Workspace } from "./types";

const RANK: Record<Role, number> = { viewer: 0, developer: 1, admin: 2, owner: 3 };
const SELECTED_KEY = "nexpulse.workspace";

type WorkspaceState = {
  me: Me;
  workspace: Workspace;
  /** Prefix for workspace API paths: /api/workspaces/{id} */
  base: string;
  can: (minimum: Role) => boolean;
  /** A platform admin is looking at a workspace they are not a member of. */
  visiting: boolean;
  select: (id: string) => void;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), staleTime: 5 * 60_000 });
}

export function WorkspaceProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  const [selected, setSelected] = useState(() => localStorage.getItem(SELECTED_KEY));
  // Platform admins can open any workspace; everyone else only their own.
  const foreignId = me.is_platform_admin && selected && !me.workspaces.some((w) => w.id === selected) ? selected : null;
  const foreign = useQuery({
    queryKey: ["workspace", foreignId],
    queryFn: () => api<Workspace>(`/api/workspaces/${foreignId}`),
    enabled: foreignId !== null,
    retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status < 500 && error.status > 0),
  });
  if (foreignId && foreign.isPending) return <Loading label="Opening the workspace" />;
  // Deleted meanwhile, or no longer allowed: back to the admin's own workspace.
  const gone = foreign.error instanceof ApiError && [403, 404].includes(foreign.error.status);
  const visited = foreignId && !gone ? foreign.data : undefined;

  const workspace =
    visited ??
    me.workspaces.find((w) => w.id === selected) ??
    me.workspaces.find((w) => w.id === me.personal_workspace_id) ??
    me.workspaces[0];

  const value: WorkspaceState = {
    me,
    workspace,
    base: `/api/workspaces/${workspace.id}`,
    can: (minimum) => Math.max(RANK[workspace.role], me.is_platform_admin ? RANK.admin : 0) >= RANK[minimum],
    visiting: visited !== undefined,
    select: (id) => {
      localStorage.setItem(SELECTED_KEY, id);
      setSelected(id);
    },
  };
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  const state = useContext(WorkspaceContext);
  if (!state) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return state;
}
