"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input, Notice, Section, Select, TextArea } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ENVIRONMENTS, PROJECT_TYPES } from "@/lib/options";
import type { Environment, Project, ProjectType, ProjectUpdate } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export function ProjectSettingsTab({ project, projectUrl }: { project: Project; projectUrl: string }) {
  const { can } = useWorkspace();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState<ProjectUpdate>({
    name: project.name,
    base_url: project.base_url,
    environment: project.environment,
    project_type: project.project_type,
    description: project.description ?? "",
  });
  const editable = can("developer");

  const save = useMutation({
    mutationFn: () => api<Project>(projectUrl, { method: "PATCH", body: { ...form, description: form.description || null } }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["project", projectUrl], updated);
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["endpoints", projectUrl] });
    },
  });
  const remove = useMutation({
    mutationFn: () => api<void>(projectUrl, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      router.push("/projects");
    },
  });

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
        className="grid max-w-3xl gap-5 md:grid-cols-2"
      >
        <Field label="Name">
          {(id) => (
            <Input id={id} required maxLength={100} disabled={!editable} value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          )}
        </Field>
        <Field label="Base URL" hint="Changing it moves every check to the new address.">
          {(id) => (
            <Input
              id={id}
              code
              required
              type="url"
              disabled={!editable}
              value={form.base_url ?? ""}
              onChange={(e) => setForm({ ...form, base_url: e.target.value })}
            />
          )}
        </Field>
        <Field label="Environment">
          {(id) => (
            <Select id={id} disabled={!editable} value={form.environment ?? "production"} onChange={(e) => setForm({ ...form, environment: e.target.value as Environment })}>
              {ENVIRONMENTS.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Kind of project">
          {(id) => (
            <Select id={id} disabled={!editable} value={form.project_type ?? "api_service"} onChange={(e) => setForm({ ...form, project_type: e.target.value as ProjectType })}>
              {PROJECT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Notes (optional)" className="md:col-span-2">
          {(id) => (
            <TextArea id={id} maxLength={1000} disabled={!editable} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          )}
        </Field>
        {save.isError && (
          <Notice tone="error" className="md:col-span-2">
            {errorText(save.error)}
          </Notice>
        )}
        {save.isSuccess && !save.isPending && (
          <Notice tone="ok" className="md:col-span-2">
            Saved.
          </Notice>
        )}
        {editable && (
          <div className="md:col-span-2">
            <Button type="submit" variant="primary" busy={save.isPending}>
              Save changes
            </Button>
          </div>
        )}
      </form>

      {can("admin") && (
        <Section title="Delete this project" className="max-w-3xl border-t border-line pt-8" description="Deletes its endpoints, credentials and check history. Monitoring of its endpoints stops.">
          {remove.isError && (
            <Notice tone="error" className="mb-3">
              {errorText(remove.error)}
            </Notice>
          )}
          <Button
            variant="danger"
            busy={remove.isPending}
            onClick={() => {
              if (window.prompt(`Type the project name to delete it: ${project.name}`) === project.name) remove.mutate();
            }}
          >
            Delete project
          </Button>
        </Section>
      )}
    </>
  );
}
