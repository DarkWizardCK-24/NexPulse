"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Providers } from "@/components/providers";
import { Button, cx, Field, Input, Notice, Tabs } from "@/components/ui";
import { errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function SignInForm() {
  use(browser("The sign-in session is kept in the browser."));
  return (
    <Providers>
      <Form />
    </Providers>
  );
}

type Mode = "password" | "link" | "signup";

/** The rules a new password must meet, shown as a live checklist. */
const RULES: { label: string; test: (password: string) => boolean }[] = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "A letter and a number", test: (p) => /[a-z]/i.test(p) && /\d/.test(p) },
];

function Form() {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("password");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (auth.session) router.replace("/");
  }, [auth.session, router]);

  if (auth.mode === "none") {
    return (
      <Notice tone="warn" className="mt-8">
        <p className="font-medium">Sign-in isn&apos;t set up yet.</p>
        <p className="mt-1 text-muted">
          Add your Supabase project&apos;s URL and anon key to <code className="font-code">.env</code> as
          NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then restart the app.
        </p>
      </Notice>
    );
  }

  const signup = auth.mode === "supabase" && mode === "signup";

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setSent(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSent(null);
    if (signup) {
      const broken = RULES.find((rule) => !rule.test(password));
      if (broken) return setError(`Password: ${broken.label.toLowerCase()}.`);
      if (password !== confirm) return setError("The two passwords don't match.");
    }
    setBusy(true);
    try {
      if (auth.mode === "dev") await auth.devSignIn(email);
      else if (mode === "password") await auth.signInWithPassword(email, password);
      else if (mode === "link") {
        await auth.sendMagicLink(email);
        setSent(`We sent a sign-in link to ${email}. Open it to sign in.`);
      } else if ((await auth.signUp(email, password, name.trim() || undefined)) === "confirm_email") {
        setSent(`Account created. Check ${email} for a link to confirm it, then sign in.`);
        setPassword("");
        setConfirm("");
      }
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  const action = auth.mode === "dev" ? "Sign in" : { password: "Sign in", link: "Email me a link", signup: "Create account" }[mode];

  return (
    <form onSubmit={submit} className="mt-8 grid gap-5">
      {auth.mode === "dev" ? (
        <Notice tone="warn">
          Local sign-in: works only on this computer while Supabase isn&apos;t connected. Any email opens its own
          workspace.
        </Notice>
      ) : (
        <Tabs
          label="How to sign in"
          value={mode}
          onChange={switchTo}
          tabs={[
            { id: "password", label: "Password" },
            { id: "link", label: "Email link" },
            { id: "signup", label: "New account" },
          ]}
        />
      )}

      {signup && (
        <Field label="Your name" hint="Optional. Shown to admins and on shared workspaces.">
          {(id) => <Input id={id} autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
      )}
      <Field label="Email">
        {(id) => (
          <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
      </Field>
      {auth.mode === "supabase" && mode !== "link" && (
        <Field label={signup ? "Choose a password" : "Password"}>
          {(id) => (
            <div className="relative">
              <Input
                id={id}
                type={show ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                required
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-16"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-pressed={show}
                className="absolute inset-y-0 right-1.5 my-auto h-7 rounded-md px-2 text-xs text-muted hover:bg-raised hover:text-text"
              >
                {show ? "Hide" : "Show"}
              </button>
            </div>
          )}
        </Field>
      )}
      {signup && (
        <>
          <ul className="-mt-2 grid gap-1 text-xs" aria-label="Password rules">
            {RULES.map((rule) => {
              const ok = rule.test(password);
              return (
                <li key={rule.label} className={cx("flex items-center gap-2", ok ? "text-ok" : "text-faint")}>
                  <span aria-hidden className={cx("size-1.5 rounded-full", ok ? "bg-ok" : "bg-line-strong")} />
                  {rule.label}
                  <span className="sr-only">{ok ? "(done)" : "(not yet)"}</span>
                </li>
              );
            })}
          </ul>
          <Field label="Confirm password">
            {(id) => (
              <Input
                id={id}
                type={show ? "text" : "password"}
                autoComplete="new-password"
                required
                maxLength={72}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-invalid={confirm.length > 0 && confirm !== password}
              />
            )}
          </Field>
        </>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      {sent && <Notice tone="ok">{sent}</Notice>}
      <Button type="submit" variant="primary" busy={busy} className="h-10">
        {busy ? "Please wait…" : action}
      </Button>

      {auth.mode === "supabase" && (
        <p className="text-center text-sm text-muted">
          {signup ? (
            <>
              Already have an account?{" "}
              <button type="button" className="text-ice hover:underline" onClick={() => switchTo("password")}>
                Sign in
              </button>
            </>
          ) : (
            <>
              New to NexPulse?{" "}
              <button type="button" className="text-ice hover:underline" onClick={() => switchTo("signup")}>
                Create an account
              </button>
            </>
          )}
        </p>
      )}
    </form>
  );
}
