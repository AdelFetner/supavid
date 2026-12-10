// POST /functions/v1/fal-webhook?id=<video id>&token=<shared secret>
// Called by the video provider when a request finishes. No JWT: the shared secret is the gate.
import { admin } from "../_shared/admin.ts";
import { friendlyError, videoUrlOf } from "../_shared/fal.ts";
import { env, json, readJson } from "../_shared/http.ts";
import { finalize, markFailed, SERVER_COLUMNS, UUID } from "../_shared/videos.ts";

function sameSecret(given: string, expected: string): boolean {
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (!sameSecret(url.searchParams.get("token") ?? "", env("WEBHOOK_SECRET"))) {
    return json({ error: "forbidden" }, 403);
  }

  // Operator check: which settings the runtime can see (names only, never values).
  if (req.method === "GET") {
    const names = [
      "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_ANON_KEY", "SUPABASE_DB_URL",
      "SERVICE_URL", "SERVICE_ROLE_KEY", "FAL_KEY", "WEBHOOK_SECRET",
      "FAL_ENDPOINT", "FAL_MODEL_LABEL", "FAL_DURATION_SEC", "FAL_RESOLUTION", "FAL_PRICE_PER_SEC",
      "FAL_AUDIO", "FAL_EXTRA_INPUT",
    ];
    return json({ env: Object.fromEntries(names.map((name) => [name, Boolean(env(name))])) });
  }
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const id = url.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return json({ error: "bad id" }, 400);

  const body = await readJson(req);
  const { data: row } = await admin().from("videos").select(SERVER_COLUMNS).eq("id", id).maybeSingle();
  if (!row) return json({ ok: true, ignored: "unknown video" });
  if (row.status === "ready") return json({ ok: true, ignored: "already ready" });

  const requestId = typeof body?.request_id === "string" ? body.request_id : "";
  if (row.fal_request_id && requestId && row.fal_request_id !== requestId) {
    return json({ ok: true, ignored: "request mismatch" });
  }

  const videoUrl = videoUrlOf(body?.payload);
  if (body?.status === "OK" && videoUrl) {
    try {
      await finalize(id, videoUrl);
      return json({ ok: true, status: "ready" });
    } catch (err) {
      // A 5xx makes the provider retry later; sync-video can also finish the job.
      console.error("finalize failed", id, (err as Error).message);
      return json({ error: "finalize failed" }, 500);
    }
  }

  const detail = JSON.stringify({ error: body?.error ?? null, payload: body?.payload ?? null }).slice(0, 800);
  console.error("provider reported an error", id, detail);
  await markFailed(id, friendlyError(detail));
  return json({ ok: true, status: "failed" });
});
