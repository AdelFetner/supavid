/**
 * End-to-end check against the deployed Supavid project, as a browser visitor would do it:
 *   anonymous sign-in -> generate-video -> wait until ready (webhook, then sync-video) -> public URL.
 * Also checks the too-short prompt, the prompt gate, the per-visitor quota, sync-video and likes.
 *
 * It starts ONE real generation (real provider cost). The quota check costs nothing: the visitor's
 * remaining slots are filled with placeholder rows for a moment instead of more generations.
 *
 * Run:  . scripts/ops-env.sh && npx --yes tsx scripts/e2e.ts
 * Free: . scripts/ops-env.sh && npx --yes tsx scripts/e2e.ts --free   (skips the real generation)
 */
import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const FREE = process.argv.includes("--free");
const PROMPT =
  "A tiny astronaut waters a glowing plant on the windowsill of a space station, Earth turning slowly outside.";
const PRESET = "claymation-mini-story";
const WAIT_LIMIT_MS = 6 * 60_000;
const SYNC_AFTER_MS = 75_000;

function fromEnvLocal(name: string): string {
  const line = readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${name}=`));
  const value = (line ?? "").slice(name.length + 1).replace(/[\s"']/g, "");
  if (!value) throw new Error(`${name} missing in .env.local`);
  return value;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (run: . scripts/ops-env.sh)`);
  return value;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Failure {
  status: number;
  code?: string;
  error?: string;
  quota?: { used: number; limit: number };
}

async function failureOf(error: unknown): Promise<Failure> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    const body = (await context.clone().json().catch(() => ({}))) as Omit<Failure, "status">;
    return { status: context.status, ...body };
  }
  return { status: 0, error: (error as Error | null)?.message };
}

let failed = 0;
function check(label: string, ok: boolean, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
}

/** One paid generation, followed to the end, then sync-video and likes on the result. */
async function realGeneration(visitor: SupabaseClient, service: SupabaseClient, url: string) {
  const startedAt = Date.now();
  const generated = await visitor.functions.invoke("generate-video", {
    body: { prompt: PROMPT, presetSlug: PRESET, remixOf: null, creatorName: "first-light" },
  });
  if (generated.error || !generated.data?.video) {
    const f = await failureOf(generated.error);
    throw new Error(`generate-video failed: HTTP ${f.status} code=${f.code} ${f.error ?? ""}`);
  }
  const video = generated.data.video as { id: string; status: string; model: string; preset_slug: string | null };
  check(
    "generate-video accepted",
    video.status === "generating",
    `id ${video.id} model="${video.model}" preset=${video.preset_slug} quota=${JSON.stringify(generated.data.quota)}`
  );

  let realtimeEvents = 0;
  const channel = visitor
    .channel(`e2e-${video.id}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "videos", filter: `id=eq.${video.id}` },
      () => {
        realtimeEvents++;
      }
    )
    .subscribe();

  let row: Record<string, unknown> | null = null;
  let syncCalls = 0;
  while (Date.now() - startedAt < WAIT_LIMIT_MS) {
    await sleep(2_000);
    const { data } = await visitor.from("videos").select("id,status,video_path,error").eq("id", video.id).maybeSingle();
    row = data;
    if (row && row.status !== "generating") break;
    // Give the webhook time to land first; then fall back to asking the server to check.
    if (Date.now() - startedAt > SYNC_AFTER_MS) {
      syncCalls++;
      await visitor.functions.invoke("sync-video", { body: { id: video.id } });
      await sleep(3_000);
    }
  }
  const elapsedSec = (Date.now() - startedAt) / 1000;
  await sleep(1_500);
  await visitor.removeChannel(channel);

  check("video became ready", row?.status === "ready", `status=${row?.status} error=${row?.error ?? "none"}`);
  console.log(`      finished by: ${syncCalls === 0 ? "webhook" : `sync-video fallback (${syncCalls} calls)`}`);
  console.log(`      realtime UPDATE events received: ${realtimeEvents}`);
  console.log(`      elapsed: ${elapsedSec.toFixed(1)} s`);

  if (row?.status === "ready") {
    const publicUrl = `${url}/storage/v1/object/public/videos/${row.video_path}`;
    const head = await fetch(publicUrl, { method: "HEAD" });
    check(
      "public file is served",
      head.ok && (head.headers.get("content-type") ?? "").startsWith("video/"),
      `HTTP ${head.status} ${head.headers.get("content-type")} ${head.headers.get("content-length")} bytes`
    );
    console.log(`      public URL: ${publicUrl}`);
  }
  const { data: costRow } = await service.from("videos").select("cost_usd,fal_endpoint").eq("id", video.id).single();
  console.log(`      cost: $${Number(costRow?.cost_usd ?? 0).toFixed(2)} (${costRow?.fal_endpoint})`);

  const synced = await visitor.functions.invoke("sync-video", { body: { id: video.id } });
  check("sync-video returns the row", synced.data?.video?.id === video.id, `status=${synced.data?.video?.status}`);

  const like = await visitor.rpc("toggle_like", { p_video_id: video.id });
  const unlike = await visitor.rpc("toggle_like", { p_video_id: video.id });
  check(
    "toggle_like on and off",
    like.data?.liked === true && like.data?.likes === 1 && unlike.data?.liked === false && unlike.data?.likes === 0,
    `${JSON.stringify(like.data ?? like.error?.message)} then ${JSON.stringify(unlike.data ?? unlike.error?.message)}`
  );
}

async function main() {
  const url = fromEnvLocal("NEXT_PUBLIC_SUPABASE_URL");
  const publishableKey = fromEnvLocal("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const visitor = createClient(url, publishableKey, { auth: { persistSession: false } });
  const service = createClient(url, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Anonymous session ------------------------------------------------------
  const { data: auth, error: authError } = await visitor.auth.signInAnonymously();
  if (authError || !auth.user) throw new Error(`anonymous sign-in failed: ${authError?.message}`);
  const userId = auth.user.id;
  check("anonymous sign-in", auth.user.is_anonymous === true, `visitor ${userId}`);

  // 2. No session -> unauthorized ------------------------------------------------
  const noSession = await fetch(`${url}/functions/v1/generate-video`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: PROMPT }),
  });
  await noSession.body?.cancel();
  check("no session is rejected", noSession.status === 401, `HTTP ${noSession.status}`);

  // 3. Prompts that must be refused before anything is reserved --------------------
  const short = await visitor.functions.invoke("generate-video", { body: { prompt: "hi" } });
  const shortFailure = await failureOf(short.error);
  check(
    "too-short prompt -> invalid_prompt",
    shortFailure.code === "invalid_prompt",
    `HTTP ${shortFailure.status} code=${shortFailure.code}`
  );

  const gated = await visitor.functions.invoke("generate-video", {
    body: { prompt: "A naked couple dancing in a hotel room, cinematic." },
  });
  const gatedFailure = await failureOf(gated.error);
  check(
    "explicit prompt -> invalid_prompt",
    gatedFailure.code === "invalid_prompt" && !gated.data?.video,
    `HTTP ${gatedFailure.status} code=${gatedFailure.code}`
  );

  const quotaBefore = await visitor.rpc("quota_status");
  check(
    "quota_status before",
    quotaBefore.data?.used === 0 && typeof quotaBefore.data?.limit === "number",
    JSON.stringify(quotaBefore.data ?? quotaBefore.error?.message)
  );

  // 4. One real generation --------------------------------------------------------
  if (FREE) console.log("SKIP  real generation (--free)");
  else await realGeneration(visitor, service, url);

  // 5. Quota: the visitor's limit is reached without paying for another video ---------
  const quotaNow = await visitor.rpc("quota_status");
  const limit = Number(quotaNow.data?.limit ?? 0);
  const missing = Math.max(limit - Number(quotaNow.data?.used ?? 0), 0);
  const fillers: string[] = [];
  try {
    for (let i = 0; i < missing; i++) {
      // Hidden, so the placeholder never shows in the public gallery.
      const { data: filler, error } = await service
        .from("videos")
        .insert({
          owner_id: userId,
          creator_name: "quota-check",
          prompt: "quota check placeholder",
          status: "generating",
          hidden: true,
        })
        .select("id")
        .single();
      if (error || !filler) throw new Error(`could not insert the placeholder: ${error?.message}`);
      fillers.push(filler.id as string);
    }
    const full = await visitor.rpc("quota_status");
    if (full.data?.used !== limit) {
      check("quota is full before the extra request", false, JSON.stringify(full.data));
    } else {
      // A clean prompt here: reaching the quota answer also proves it passed the prompt gate.
      const extra = await visitor.functions.invoke("generate-video", { body: { prompt: PROMPT } });
      const f = await failureOf(extra.error);
      check(
        `generation number ${limit + 1} -> quota_user`,
        f.code === "quota_user" && !extra.data?.video,
        `HTTP ${f.status} code=${f.code} quota=${JSON.stringify(f.quota)}`
      );
    }
  } finally {
    if (fillers.length) await service.from("videos").delete().in("id", fillers);
  }

  console.log(failed === 0 ? "\nALL CHECKS PASSED" : `\n${failed} CHECK(S) FAILED`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("e2e aborted:", (err as Error).message);
  process.exit(1);
});
