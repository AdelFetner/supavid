// Server-side reads for share pages, metadata and the sitemap. Import only from server code.
import { createClient } from "@supabase/supabase-js";
import { TRENDING_PRESETS } from "@/lib/data/presets";
import { VIDEO_COLUMNS, type VideoRow } from "@/lib/supavid/types";

/** Canonical origin for links, share URLs and metadata. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://supavid.vercel.app").replace(/\/+$/, "");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isVideoId(value: string): boolean {
  return UUID.test(value);
}

export function videoUrl(id: string): string {
  return `${SITE_URL}/v/${id}`;
}

/** Server-side reads use the publishable key, so RLS decides what is visible, same as in the browser. */
function serverClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

/** One video by id, or null when it does not exist, is hidden by RLS, or the table is unavailable. */
export async function getVideo(id: string): Promise<VideoRow | null> {
  if (!isVideoId(id)) return null;
  try {
    const { data, error } = await serverClient()
      .from("videos")
      .select(VIDEO_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (error || !data) return null;
    return data as unknown as VideoRow;
  } catch {
    return null;
  }
}

/** Newest ready videos, for the sitemap. Empty when the table is unavailable. */
export async function listReadyVideoIds(limit = 100): Promise<Array<{ id: string; created_at: string }>> {
  try {
    const { data, error } = await serverClient()
      .from("videos")
      .select("id,created_at")
      .eq("status", "ready")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as Array<{ id: string; created_at: string }>;
  } catch {
    return [];
  }
}

/** Display name of a style, from the presets table with the local list as fallback. */
export async function getStyleName(slug: string | null): Promise<string | null> {
  if (!slug) return null;
  const local = TRENDING_PRESETS.find((preset) => preset.slug === slug)?.name ?? null;
  try {
    const { data } = await serverClient().from("presets").select("name").eq("slug", slug).maybeSingle();
    return (data as { name?: string } | null)?.name ?? local;
  } catch {
    return local;
  }
}

/** "A golden retriever in a tiny chef hat…" — one line, cut on a word boundary. */
export function promptExcerpt(prompt: string, max = 70): string {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:!?-]+$/, "")}…`;
}
