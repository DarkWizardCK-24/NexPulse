// Public settings (NEXT_PUBLIC_* are baked into the browser bundle; never put secrets here).
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** supabase: real sign-in. dev: local-only sign-in for trying the app without Supabase. */
export const authMode: "supabase" | "dev" | "none" =
  supabaseUrl && supabaseKey
    ? "supabase"
    : process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_DEV_LOGIN === "true"
      ? "dev"
      : "none";

export const supabaseConfig = { url: supabaseUrl, key: supabaseKey };

/**
 * Where links in sign-up and sign-in emails send people. Set NEXT_PUBLIC_SITE_URL to the
 * live address (https://nex-pulse.vercel.app) so an email opens the real app even when the
 * account was created from another address; otherwise links return to the current site.
 * Supabase only follows it if it's listed under Authentication, URL Configuration, Redirect URLs.
 */
export function siteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return configured || window.location.origin;
}
