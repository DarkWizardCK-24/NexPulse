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
