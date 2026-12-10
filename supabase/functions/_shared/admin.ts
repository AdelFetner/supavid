import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { env } from "./http.ts";

// The Edge runtime injects SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The SERVICE_* names are an
// optional override set with `supabase secrets set` (the SUPABASE_ prefix is reserved there).
export function projectUrl(): string {
  return env("SERVICE_URL") || env("SUPABASE_URL");
}

let client: SupabaseClient | null = null;

/** Service-role client: bypasses RLS. Never return its raw rows to a caller without picking columns. */
export function admin(): SupabaseClient {
  if (!client) {
    const key = env("SERVICE_ROLE_KEY") || env("SUPABASE_SERVICE_ROLE_KEY");
    const url = projectUrl();
    if (!url || !key) throw new Error("Supabase URL or service key missing in the function environment");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

/** Resolves the visitor from the Authorization header. Returns null for a missing or invalid token. */
export async function visitorId(req: Request): Promise<string | null> {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}
