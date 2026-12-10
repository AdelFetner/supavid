// POST /functions/v1/sync-video  (requires the visitor's session JWT)
// Body: { id }   200: { video: VideoRow }
// Fallback for a lost webhook: the owner's browser asks the server to check the provider.
import { admin, visitorId } from "../_shared/admin.ts";
import { friendlyError, progress } from "../_shared/fal.ts";
import { failure, json, preflight, readJson } from "../_shared/http.ts";
import { finalize, markFailed, publicRow, SERVER_COLUMNS, UUID } from "../_shared/videos.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "POST") return failure("provider", "Use POST.", undefined, 405);

  try {
    const visitor = await visitorId(req);
    if (!visitor) return failure("unauthorized", "A visitor session is required.");

    const body = await readJson(req);
    const id = typeof body?.id === "string" ? body.id : "";
    if (!UUID.test(id)) return failure("provider", "Unknown video.", undefined, 404);

    const { data: row } = await admin().from("videos").select(SERVER_COLUMNS).eq("id", id).maybeSingle();
    if (!row) return failure("provider", "Unknown video.", undefined, 404);

    // Only the owner triggers a provider check; everyone else just gets the current row.
    const canCheck =
      row.status === "generating" && row.owner_id === visitor && row.fal_status_url && row.fal_response_url;
    if (canCheck) {
      const state = await progress(row.fal_status_url as string, row.fal_response_url as string);
      if (state.state === "done") {
        await finalize(id, state.videoUrl);
      } else if (state.state === "error") {
        console.error("provider reported an error", id, state.detail);
        await markFailed(id, friendlyError(state.detail));
      }
    }

    const video = await publicRow(id);
    if (!video) return failure("provider", "Unknown video.", undefined, 404);
    return json({ video });
  } catch (err) {
    console.error("sync-video crashed", (err as Error).message);
    return failure("provider", "The video could not be checked. Try again.");
  }
});
