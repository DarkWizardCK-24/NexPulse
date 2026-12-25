"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authMode, siteUrl, supabaseConfig } from "./config";

type Session = { email: string | null };

type Auth = {
  mode: typeof authMode;
  ready: boolean;
  session: Session | null;
  getToken: () => Promise<string | null>;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<"signed_in" | "confirm_email">;
  sendMagicLink: (email: string) => Promise<void>;
  devSignIn: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);
const DEV_KEY = "nexpulse.dev-session";

let supabase: SupabaseClient | null = null;
function client(): SupabaseClient {
  supabase ??= createClient(supabaseConfig.url, supabaseConfig.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return supabase;
}

type DevSession = { token: string; email: string; expiresAt: number };

function readDevSession(): DevSession | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DEV_KEY) ?? "null") as DevSession | null;
    return saved && saved.expiresAt > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

function fail(message: string | undefined): never {
  throw new Error(message || "Sign-in failed. Try again.");
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    if (authMode !== "dev") return null;
    const dev = readDevSession();
    return dev ? { email: dev.email } : null;
  });
  const [ready, setReady] = useState(authMode !== "supabase");

  useEffect(() => {
    if (authMode !== "supabase") return;
    const auth = client().auth;
    auth.getSession().then(({ data }) => {
      setSession(data.session ? { email: data.session.user.email ?? null } : null);
      setReady(true);
    });
    const { data } = auth.onAuthStateChange((_event, next) => {
      setSession(next ? { email: next.user.email ?? null } : null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const getToken = useCallback(async () => {
    if (authMode === "supabase") return (await client().auth.getSession()).data.session?.access_token ?? null;
    if (authMode === "dev") return readDevSession()?.token ?? null;
    return null;
  }, []);

  const value = useMemo<Auth>(
    () => ({
      mode: authMode,
      ready,
      session,
      getToken,
      async signInWithPassword(email, password) {
        const { error } = await client().auth.signInWithPassword({ email, password });
        if (error) fail(error.message === "Invalid login credentials" ? "Wrong email or password." : error.message);
      },
      async signUp(email, password, fullName) {
        const { data, error } = await client().auth.signUp({
          email,
          password,
          options: { emailRedirectTo: siteUrl(), data: fullName ? { full_name: fullName } : undefined },
        });
        if (error) fail(error.message);
        return data.session ? "signed_in" : "confirm_email";
      },
      async sendMagicLink(email) {
        const { error } = await client().auth.signInWithOtp({
          email,
          options: { emailRedirectTo: siteUrl() },
        });
        if (error) fail(error.message);
      },
      async devSignIn(email) {
        const response = await fetch("/api/dev-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) fail(body.error);
        localStorage.setItem(DEV_KEY, JSON.stringify(body));
        setSession({ email: body.email });
      },
      async signOut() {
        if (authMode === "supabase") await client().auth.signOut();
        localStorage.removeItem(DEV_KEY);
        setSession(null);
      },
    }),
    [ready, session, getToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}
