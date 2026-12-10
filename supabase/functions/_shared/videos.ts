import { admin } from "./admin.ts";

export const BUCKET = "videos";

/** The only columns a caller ever receives: the VideoRow of the client contract. */
export const VIDEO_COLUMNS =
  "id,created_at,owner_id,creator_name,prompt,preset_slug,status,model,duration_sec,video_path,poster_path,error,likes,is_seed,remix_of";

/** Server-side view of a row: the public columns plus the provider bookkeeping. */
export const SERVER_COLUMNS = `${VIDEO_COLUMNS},fal_request_id,fal_status_url,fal_response_url`;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function publicRow(id: string): Promise<Record<string, unknown> | null> {
  const { data } = await admin().from("videos").select(VIDEO_COLUMNS).eq("id", id).maybeSingle();
  return (data as Record<string, unknown> | null) ?? null;
}

/**
 * Copies the finished file from the provider into the bucket and marks the row ready.
 * Safe to run twice (webhook and sync can race): the upload overwrites and the update is the same.
 */
export async function finalize(id: string, sourceUrl: string): Promise<void> {
  const res = await fetch(sourceUrl);
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`download ${res.status}`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength === 0) throw new Error("download was empty");

  const path = `gen/${id}.mp4`;
  const { error: uploadError } = await admin().storage.from(BUCKET).upload(path, bytes, {
    contentType: "video/mp4",
    cacheControl: "31536000",
    upsert: true,
  });
  if (uploadError) throw new Error(`upload: ${uploadError.message}`);

  const { error } = await admin()
    .from("videos")
    .update({ status: "ready", video_path: path, error: null })
    .eq("id", id)
    .neq("status", "ready");
  if (error) throw new Error(`update: ${error.message}`);
}

/** Marks a video failed. A failed video costs nothing and does not count against the visitor. */
export async function markFailed(id: string, message: string): Promise<void> {
  await admin()
    .from("videos")
    .update({ status: "failed", error: message, cost_usd: 0 })
    .eq("id", id)
    .eq("status", "generating");
}
