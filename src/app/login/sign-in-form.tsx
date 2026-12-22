"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Providers } from "@/components/providers";
import { Button, Field, Input, Notice, Tabs } from "@/components/ui";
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

function Form() {
  const auth = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
          Add your Supabase project&apos;s URL and anon key to <code className="font-code">.env.local</code> as
          NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then restart the app.
        </p>
      </Notice>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSent(null);
    try {
      if (auth.mode === "dev") await auth.devSignIn(email);
      else if (mode === "password") await auth.signInWithPassword(email, password);
      else if (mode === "link") {
        await auth.sendMagicLink(email);
        setSent(`We sent a sign-in link to ${email}. Open it on this device.`);
      } else if ((await auth.signUp(email, password)) === "confirm_email") {
        setSent(`Check ${email} for a link to confirm your account, then sign in.`);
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
          onChange={(next) => {
            setMode(next);
            setError(null);
            setSent(null);
          }}
          tabs={[
            { id: "password", label: "Password" },
            { id: "link", label: "Email link" },
            { id: "signup", label: "New account" },
          ]}
        />
      )}
      <Field label="Email">
        {(id) => (
          <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        )}
      </Field>
      {auth.mode === "supabase" && mode !== "link" && (
        <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={mode === "signup" ? 8 : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {sent && <Notice tone="ok">{sent}</Notice>}
      <Button type="submit" variant="primary" busy={busy} className="h-10">
        {busy ? "Please wait…" : action}
      </Button>
    </form>
  );
}
