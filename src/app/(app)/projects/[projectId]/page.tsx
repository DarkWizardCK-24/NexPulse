"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Icon, Loading, Notice, Tabs } from "@/components/ui";
import { CredentialsTab } from "@/components/project/credentials";
import { EndpointsTab } from "@/components/project/endpoints";
import { ImportTab } from "@/components/project/importer";
import { ProjectHealthPanel, ProjectHero } from "@/components/project/overview";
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
      <Link href="/projects" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text">
        <Icon name="back" className="size-4" />
        Projects
      </Link>
      <ProjectHero project={p} />
      {tab === "endpoints" && <ProjectHealthPanel project={p} />}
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
