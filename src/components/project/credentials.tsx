"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Check, Code, Empty, Field, Input, Loading, Notice, Panel, Select } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { ago, plural } from "@/lib/format";
import { CREDENTIAL_KINDS } from "@/lib/options";
import type { Credential, CredentialCreate, CredentialKind } from "@/lib/types";
import { useWorkspace } from "@/lib/workspace";

export function CredentialsTab({ projectUrl }: { projectUrl: string }) {
  const { can } = useWorkspace();
  const [editing, setEditing] = useState<Credential | "new" | null>(null);
  const credentials = useQuery({
    queryKey: ["credentials", projectUrl],
    queryFn: () => api<Credential[]>(`${projectUrl}/credentials`),
  });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-[64ch] text-muted">
          Endpoints that need sign-in are checked with a credential: a token or key for your own API. It&apos;s stored
          encrypted and never shown again; replace it to change it.
        </p>
        {can("developer") && editing === null && (
          <Button variant="primary" onClick={() => setEditing("new")}>
            Add a credential
          </Button>
        )}
      </div>

      {editing !== null && (
        <CredentialForm projectUrl={projectUrl} existing={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
      )}

      {credentials.isPending ? (
        <Loading />
      ) : credentials.isError ? (
        <Notice tone="error">{errorText(credentials.error)}</Notice>
      ) : credentials.data.length === 0 ? (
        editing === null && (
          <Empty title="No credentials">
            Endpoints that need sign-in answer 401 without one, and show as down.
          </Empty>
        )
      ) : (
        <ul className="border-b border-line">
          {credentials.data.map((c) => (
            <CredentialRow key={c.id} credential={c} projectUrl={projectUrl} onReplace={() => setEditing(c)} />
          ))}
        </ul>
      )}
    </>
  );
}

function CredentialRow({ credential, projectUrl, onReplace }: { credential: Credential; projectUrl: string; onReplace: () => void }) {
  const { can } = useWorkspace();
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => api<void>(`${projectUrl}/credentials/${credential.id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["credentials", projectUrl] }),
  });
  const kind = CREDENTIAL_KINDS.find((k) => k.id === credential.kind);

  return (
    <li className="flex flex-wrap items-center gap-4 border-t border-line py-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{credential.name}</p>
        <p className="text-sm text-muted">
          {kind?.label}
          {credential.header_name && (
            <>
              {" in "}
              <Code>{credential.header_name}</Code>
            </>
          )}
          <span className="text-faint">
            {" "}
            used by {plural(credential.used_by, "endpoint")}, changed {ago(credential.updated_at)}
          </span>
        </p>
        {remove.isError && <p className="mt-1 text-sm text-bad">{errorText(remove.error)}</p>}
      </div>
      {can("developer") && (
        <div className="flex gap-2">
          <Button onClick={onReplace}>Replace</Button>
          <Button
            variant="danger"
            busy={remove.isPending}
            onClick={() => {
              const warning = credential.used_by
                ? ` ${plural(credential.used_by, "endpoint")} will be checked without sign-in.`
                : "";
              if (window.confirm(`Delete ${credential.name}?${warning}`)) remove.mutate();
            }}
          >
            Delete
          </Button>
        </div>
      )}
    </li>
  );
}

type Secret = { token: string; header_name: string; value: string; username: string; password: string };

function CredentialForm({ projectUrl, existing, onDone }: { projectUrl: string; existing: Credential | null; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(existing?.name ?? "");
  const [kind, setKind] = useState<CredentialKind>(existing?.kind ?? "bearer");
  const [secret, setSecret] = useState<Secret>({
    token: "",
    header_name: existing?.header_name ?? "X-API-Key",
    value: "",
    username: "",
    password: "",
  });
  const [applyToAll, setApplyToAll] = useState(true);
  const set = (key: keyof Secret) => (e: React.ChangeEvent<HTMLInputElement>) => setSecret({ ...secret, [key]: e.target.value });

  const save = useMutation({
    mutationFn: () => {
      const fields =
        kind === "bearer"
          ? { token: secret.token }
          : kind === "header"
            ? { header_name: secret.header_name, value: secret.value }
            : { username: secret.username, password: secret.password };
      return existing
        ? api<Credential>(`${projectUrl}/credentials/${existing.id}`, { method: "PUT", body: { kind, name, ...fields } })
        : api<Credential>(`${projectUrl}/credentials`, {
            method: "POST",
            body: { kind, name, apply_to_auth_endpoints: applyToAll, ...fields } satisfies Partial<CredentialCreate>,
          });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["credentials", projectUrl] });
      void queryClient.invalidateQueries({ queryKey: ["monitors"] });
      onDone();
    },
  });

  return (
    <Panel className="mb-8">
      <form
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
        className="grid gap-5 md:grid-cols-2"
      >
        <h2 className="text-lg font-semibold md:col-span-2">{existing ? `Replace ${existing.name}` : "Add a credential"}</h2>
        <Field label="Name" hint="For you, e.g. “Monitoring token”.">
          {(id) => <Input id={id} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Type" hint={CREDENTIAL_KINDS.find((k) => k.id === kind)?.hint}>
          {(id) => (
            <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as CredentialKind)}>
              {CREDENTIAL_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {kind === "bearer" && (
          <Field label="Token" className="md:col-span-2">
            {(id) => <Input id={id} code required type="password" maxLength={8192} value={secret.token} onChange={set("token")} />}
          </Field>
        )}
        {kind === "header" && (
          <>
            <Field label="Header name">
              {(id) => <Input id={id} code required maxLength={100} value={secret.header_name} onChange={set("header_name")} />}
            </Field>
            <Field label="Header value">
              {(id) => <Input id={id} code required type="password" maxLength={8192} value={secret.value} onChange={set("value")} />}
            </Field>
          </>
        )}
        {kind === "basic" && (
          <>
            <Field label="Username">
              {(id) => <Input id={id} required maxLength={200} value={secret.username} onChange={set("username")} />}
            </Field>
            <Field label="Password">
              {(id) => <Input id={id} required type="password" maxLength={1024} value={secret.password} onChange={set("password")} />}
            </Field>
          </>
        )}
        {!existing && (
          <div className="md:col-span-2">
            <Check
              checked={applyToAll}
              onChange={setApplyToAll}
              label="Use it for this project's endpoints that need sign-in"
              hint="Only those that don't have a credential yet."
            />
          </div>
        )}
        <p className="text-xs text-faint md:col-span-2">
          Use a token with read-only access if your API offers one. Checks send the endpoint&apos;s own method; write methods only after you confirm.
        </p>
        {save.isError && (
          <Notice tone="error" className="md:col-span-2">
            {errorText(save.error)}
          </Notice>
        )}
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" variant="primary" busy={save.isPending}>
            {existing ? "Replace credential" : "Save credential"}
          </Button>
          <Button onClick={onDone}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}
