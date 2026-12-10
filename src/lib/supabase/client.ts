import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Browser Supabase client (publishable key). All access is governed by RLS. */
export function getSupabase(): SupabaseClient {
  if (!client) {
    client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: true, autoRefreshToken: true } }
    );
  }
  return client;
}

let sessionPromise: Promise<string | null> | null = null;

/**
 * Silent Anonymous Auth: there is no login screen, but every visitor gets a user id so they can
 * own their videos, like others and have a per-person quota. Resolves to the user id, or null.
 */
export function ensureSession(): Promise<string | null> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const supabase = getSupabase();
      const { data: existing } = await supabase.auth.getSession();
      if (existing.session?.user) return existing.session.user.id;
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error || !data.user) {
        sessionPromise = null;
        return null;
      }
      return data.user.id;
    })();
  }
  return sessionPromise;
}
