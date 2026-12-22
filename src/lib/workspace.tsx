"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useState } from "react";
import { api } from "./api";
import type { Me, Role, Workspace } from "./types";

const RANK: Record<Role, number> = { viewer: 0, developer: 1, admin: 2, owner: 3 };
const SELECTED_KEY = "nexpulse.workspace";

type WorkspaceState = {
  me: Me;
  workspace: Workspace;
  /** Prefix for workspace API paths: /api/workspaces/{id} */
  base: string;
  can: (minimum: Role) => boolean;
  select: (id: string) => void;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function useMe() {
  return useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/api/me"), staleTime: 5 * 60_000 });
}

export function WorkspaceProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  const [selected, setSelected] = useState(() => localStorage.getItem(SELECTED_KEY));
  const workspace =
    me.workspaces.find((w) => w.id === selected) ??
    me.workspaces.find((w) => w.id === me.personal_workspace_id) ??
    me.workspaces[0];

  const value: WorkspaceState = {
    me,
    workspace,
    base: `/api/workspaces/${workspace.id}`,
    can: (minimum) => RANK[workspace.role] >= RANK[minimum],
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
