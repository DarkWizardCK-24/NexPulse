"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button, Check, Code, cx, Field, Input, Method, Notice, Panel, Tabs, TextArea, row, td, th } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, plural } from "@/lib/format";
import type { ImportPreview, ImportResult, ImportSource, PreviewEndpoint, Project } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

type Source = "url" | "file";

export function ImportTab({ project, projectUrl, onDone }: { project: Project; projectUrl: string; onDone: () => void }) {
  const { can } = useWorkspace();
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  if (!can("developer")) return <Notice>Importing endpoints needs the developer role or higher.</Notice>;

  if (result) {
    return (
      <Panel>
        <h2 className="text-lg font-semibold">Import finished</h2>
        <p className="mt-2 text-muted">
          {plural(result.created, "new endpoint")}, {result.updated} updated, {result.unchanged} unchanged
          {result.removed > 0 && `, ${result.removed} removed`}
          {result.missing > 0 && `, ${result.missing} no longer in the document`}. {plural(result.monitored, "endpoint")}{" "}
          {result.monitored === 1 ? "is" : "are"} now monitored; checks start within a minute.
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="primary" onClick={onDone}>
            See endpoints
          </Button>
          <Button
            onClick={() => {
              setResult(null);
              setPreview(null);
            }}
          >
            Import again
          </Button>
        </div>
      </Panel>
    );
  }

  return preview ? (
    <Review preview={preview} projectUrl={projectUrl} onBack={() => setPreview(null)} onApplied={setResult} />
  ) : (
    <Choose project={project} projectUrl={projectUrl} onPreview={setPreview} />
  );
}

function Choose({ project, projectUrl, onPreview }: { project: Project; projectUrl: string; onPreview: (p: ImportPreview) => void }) {
  const [source, setSource] = useState<Source>("url");
  const [url, setUrl] = useState(`${project.base_url.replace(/\/$/, "")}/openapi.json`);
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const sources = useQuery({
    queryKey: ["import-sources", projectUrl],
    queryFn: () => api<ImportSource[]>(`${projectUrl}/imports/sources`),
  });

  const run = useMutation({
    mutationFn: () =>
      api<ImportPreview>(`${projectUrl}/imports/preview`, {
        method: "POST",
        body: source === "url" ? { url } : { content },
      }),
    onSuccess: onPreview,
  });

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFileName(null);
      setContent("");
      window.alert("That file is larger than 5 MB.");
      return;
    }
    setFileName(file.name);
    setContent(await file.text());
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate();
        }}
      >
        <Tabs
          label="Where the endpoints come from"
          value={source}
          onChange={setSource}
          tabs={[
            { id: "url", label: "From a URL" },
            { id: "file", label: "From a file" },
          ]}
        />
        {source === "url" ? (
          <Field label="Document URL" hint="An OpenAPI (Swagger) document in JSON or YAML, or a Postman collection.">
            {(id) => <Input id={id} code required type="url" value={url} onChange={(e) => setUrl(e.target.value)} />}
          </Field>
        ) : (
          <div className="grid gap-4">
            <Field label="Upload a file" hint="openapi.json, swagger.yaml, or a Postman collection export (v2.1). Up to 5 MB.">
              {(id) => (
                <input
                  id={id}
                  type="file"
                  accept=".json,.yaml,.yml,application/json,application/yaml,text/yaml"
                  onChange={(e) => readFile(e.target.files?.[0])}
                  className="text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-raised file:px-3 file:py-2 file:text-text"
                />
              )}
            </Field>
            <Field label={fileName ? `Contents of ${fileName}` : "Or paste it here"}>
              {(id) => <TextArea id={id} code rows={8} value={content} onChange={(e) => setContent(e.target.value)} />}
            </Field>
          </div>
        )}
        {run.isError && (
          <Notice tone="error" className="mt-4">
            {errorText(run.error)}
          </Notice>
        )}
        <Button type="submit" variant="primary" className="mt-5" busy={run.isPending} disabled={source === "file" && !content.trim()}>
          {run.isPending ? "Reading…" : "Preview endpoints"}
        </Button>
        <p className="mt-2 text-xs text-faint">Nothing changes until you confirm on the next screen.</p>
      </form>

      <aside className="text-sm">
        <h2 className="font-semibold">Where to find the document</h2>
        <dl className="mt-3 grid gap-4 text-muted">
          <div>
            <dt className="text-text">Python: FastAPI</dt>
            <dd>
              Built in at <Code>/openapi.json</Code>. The URL is already filled in.
            </dd>
          </div>
          <div>
            <dt className="text-text">PHP: Laravel</dt>
            <dd>
              L5-Swagger serves <Code>/docs/api-docs.json</Code>, Scramble serves <Code>/docs/api.json</Code>. Or export a
              Postman collection.
            </dd>
          </div>
          <div>
            <dt className="text-text">Node: Express, NestJS</dt>
            <dd>
              NestJS Swagger serves <Code>/api-json</Code>. With swagger-jsdoc, use the URL your app serves the spec on. Or
              export a Postman collection.
            </dd>
          </div>
        </dl>
        {sources.data && sources.data.length > 0 && (
          <>
            <h2 className="mt-8 font-semibold">Imported before</h2>
            <ul className="mt-2">
              {sources.data.map((s) => (
                <li key={s.id} className="border-t border-line py-2.5">
                  <span className="block truncate">{s.title ?? s.url ?? "Uploaded file"}</span>
                  <span className="text-xs text-faint">
                    {plural(s.endpoint_count, "endpoint")}, {ago(s.last_imported_at)}
                  </span>
                  {s.url && (
                    <button type="button" className="ml-3 text-xs text-ice hover:underline" onClick={() => { setSource("url"); setUrl(s.url ?? ""); }}>
                      Use again
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}

function whyNot(endpoint: PreviewEndpoint): string | null {
  if (endpoint.writes_data && !endpoint.can_monitor) return "Changes data: turn on its check from the endpoint list after importing";
  return null;
}

function Review({
  preview,
  projectUrl,
  onBack,
  onApplied,
}: {
  preview: ImportPreview;
  projectUrl: string;
  onBack: () => void;
  onApplied: (result: ImportResult) => void;
}) {
  const queryClient = useQueryClient();
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [monitored, setMonitored] = useState<Set<string>>(() => new Set(preview.endpoints.filter((e) => e.monitor).map((e) => e.key)));
  const [paths, setPaths] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      preview.endpoints
        .filter((e) => e.has_path_params)
        .map((e) => [e.key, e.check_path ?? e.path.replace(/\{[^}]+\}/g, "1")]),
    ),
  );
  const [removeMissing, setRemoveMissing] = useState(false);
  const s = preview.summary;

  const toggle = (set: Set<string>, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  };

  const chosenMonitors = useMemo(
    () => preview.endpoints.filter((e) => monitored.has(e.key) && !excluded.has(e.key) && e.can_monitor),
    [preview.endpoints, monitored, excluded],
  );

  const apply = useMutation({
    mutationFn: () =>
      api<ImportResult>(`${projectUrl}/imports/${preview.draft_id}/apply`, {
        method: "POST",
        body: {
          exclude: [...excluded],
          monitor: chosenMonitors.map((e) => e.key),
          check_paths: Object.fromEntries(chosenMonitors.filter((e) => e.has_path_params).map((e) => [e.key, paths[e.key]])),
          remove_missing: removeMissing,
        },
      }),
    onSuccess: (result) => {
      for (const key of ["endpoints", "dashboard", "monitors", "import-sources"]) void queryClient.invalidateQueries({ queryKey: [key] });
      onApplied(result);
    },
  });

  return (
    <>
      <div className="mb-6">
        <h2 className="text-lg font-semibold">
          {preview.title ?? "Your API"}
          {preview.version && <span className="ml-2 font-normal text-muted">version {preview.version}</span>}
        </h2>
        <p className="mt-1 text-muted">
          {plural(s.total, "endpoint")} found: {s.new} new, {s.changed} changed, {s.unchanged} unchanged
          {s.missing > 0 && `, ${s.missing} no longer listed`}. We suggest monitoring {s.suggested_monitors}: the GET
          endpoints that can be checked safely.
        </p>
        {preview.server_url && (
          <p className="mt-1 text-sm text-faint">
            The document lists its server as <Code>{preview.server_url}</Code>; checks use this project&apos;s base URL.
          </p>
        )}
      </div>
      {preview.warnings.length > 0 && (
        <Notice tone="warn" className="mb-6">
          <ul className="grid gap-1">
            {preview.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Notice>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr>
              <th className={th}>Import</th>
              <th className={th}>Endpoint</th>
              <th className={th}>Change</th>
              <th className={th}>Monitor</th>
            </tr>
          </thead>
          <tbody>
            {preview.endpoints.map((e) => {
              const included = !excluded.has(e.key);
              const watching = included && e.can_monitor && monitored.has(e.key);
              return (
                <tr key={e.key} className={cx(row, !included && "opacity-50")}>
                  <td className={cx(td, "w-16")}>
                    <input
                      type="checkbox"
                      aria-label={`Import ${e.method} ${e.path}`}
                      className="size-4 accent-[var(--color-ice)]"
                      checked={included}
                      onChange={(ev) => setExcluded(toggle(excluded, e.key, !ev.target.checked))}
                    />
                  </td>
                  <td className={td}>
                    <span className="flex items-baseline gap-3">
                      <span className="w-14 shrink-0">
                        <Method method={e.method} />
                      </span>
                      <Code>{e.path}</Code>
                    </span>
                    <span className="ml-[4.25rem] block text-xs text-faint">
                      {e.name !== `${e.method} ${e.path}` && e.name}
                      {e.requires_auth && <span className="ml-2">needs sign-in</span>}
                      {e.deprecated && <span className="ml-2">deprecated</span>}
                    </span>
                  </td>
                  <td className={cx(td, "w-24 capitalize", e.change === "new" ? "text-ice" : e.change === "changed" ? "text-warn" : "text-faint")}>
                    {e.change}
                  </td>
                  <td className={cx(td, "w-72")}>
                    {e.can_monitor ? (
                      <div className="grid gap-2">
                        <Check
                          checked={watching}
                          disabled={!included}
                          onChange={(on) => setMonitored(toggle(monitored, e.key, on))}
                          label={watching ? "Monitored" : "Not monitored"}
                        />
                        {watching && e.has_path_params && (
                          <Input
                            code
                            aria-label={`Real path to check for ${e.path}`}
                            value={paths[e.key] ?? ""}
                            onChange={(ev) => setPaths({ ...paths, [e.key]: ev.target.value })}
                          />
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-faint">{whyNot(e) ?? "Can't be checked"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {preview.missing.length > 0 && (
        <div className="mt-8">
          <h3 className="font-semibold">No longer in the document</h3>
          <ul className="mt-2 grid gap-1 text-sm">
            {preview.missing.map((m) => (
              <li key={m.key} className="flex gap-3">
                <span className="w-14">
                  <Method method={m.method} />
                </span>
                <Code>{m.path}</Code>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Check
              checked={removeMissing}
              onChange={setRemoveMissing}
              label="Delete these from NexPulse"
              hint="Otherwise they stay, marked as missing, with their history."
            />
          </div>
        </div>
      )}

      {apply.isError && (
        <Notice tone="error" className="mt-6">
          {errorText(apply.error)}
        </Notice>
      )}
      <div className="sticky bottom-0 mt-8 flex flex-wrap items-center gap-3 border-t border-line bg-ink py-4">
        <Button variant="primary" busy={apply.isPending} onClick={() => apply.mutate()}>
          Import {plural(preview.endpoints.length - excluded.size, "endpoint")}
        </Button>
        <Button onClick={onBack}>Back</Button>
        <span className="text-sm text-muted">{plural(chosenMonitors.length, "endpoint")} will be monitored.</span>
      </div>
    </>
  );
}
