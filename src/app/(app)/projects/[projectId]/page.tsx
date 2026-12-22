"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Code, Loading, Notice, PageHeader, Tabs } from "@/components/ui";
import { CredentialsTab } from "@/components/project/credentials";
import { EndpointsTab } from "@/components/project/endpoints";
import { ImportTab } from "@/components/project/importer";
import { ProjectSettingsTab } from "@/components/project/settings";
import { api, errorText } from "@/lib/api";
import type { Project } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

const TABS = [
  { id: "endpoints", label: "Endpoints" },
  { id: "import", label: "Import" },
  { id: "credentials", label: "Credentials" },
  { id: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { base } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "endpoints") as Tab;
  const projectUrl = `${base}/projects/${projectId}`;
  const project = useQuery({ queryKey: ["project", projectUrl], queryFn: () => api<Project>(projectUrl) });

  if (project.isPending) return <Loading />;
  if (project.isError) return <Notice tone="error">{errorText(project.error)}</Notice>;
  const p = project.data;

  return (
    <>
      <PageHeader
        back={{ href: "/projects", label: "Projects" }}
        title={p.name}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Code>{p.base_url}</Code>
            <span className="capitalize">{p.environment}</span>
          </span>
        }
      />
      <Tabs
        label="Project sections"
        value={tab}
        onChange={(next) => router.replace(`/projects/${projectId}${next === "endpoints" ? "" : `?tab=${next}`}`, { scroll: false })}
        tabs={[...TABS]}
      />
      {tab === "endpoints" && <EndpointsTab project={p} projectUrl={projectUrl} />}
      {tab === "import" && <ImportTab project={p} projectUrl={projectUrl} onDone={() => router.replace(`/projects/${projectId}`)} />}
      {tab === "credentials" && <CredentialsTab projectUrl={projectUrl} />}
      {tab === "settings" && <ProjectSettingsTab project={p} projectUrl={projectUrl} />}
    </>
  );
}
