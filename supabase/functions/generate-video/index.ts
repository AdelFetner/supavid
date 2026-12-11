// POST /functions/v1/generate-video  (requires the visitor's session JWT)
// Body: { prompt, presetSlug?, remixOf?, creatorName?, durationSec? (4-15) }
// 200:  { video: VideoRow, quota: { used, limit } }
// else: { error, code, quota? }
import { admin, projectUrl, visitorId } from "../_shared/admin.ts";
import { configForDuration, costOf, submit } from "../_shared/fal.ts";
import { env, failure, json, preflight, readJson, type ErrorCode } from "../_shared/http.ts";
import { blockedReason } from "../_shared/moderation.ts";
import { markFailed, publicRow, UUID } from "../_shared/videos.ts";

const PROMPT_MIN = 8;
const PROMPT_MAX = 400;
const NAME_MAX = 32;

function cleanName(value: unknown): string {
  if (typeof value !== "string") return "anon";
  // deno-lint-ignore no-control-regex
  const name = value.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  return name || "anon";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return preflight();
  if (req.method !== "POST") return failure("provider", "Use POST.", undefined, 405);

  try {
    const owner = await visitorId(req);
    if (!owner) return failure("unauthorized", "A visitor session is required.");

    const body = await readJson(req);
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < PROMPT_MIN) {
      return failure("invalid_prompt", `Describe the video in at least ${PROMPT_MIN} characters.`);
    }
    if (prompt.length > PROMPT_MAX) {
      return failure("invalid_prompt", `Keep the prompt under ${PROMPT_MAX} characters.`);
    }

    // The gallery is public: refuse what must never be shown, before anything is reserved or paid for.
    const blocked = blockedReason(prompt);
    if (blocked) {
      console.warn("prompt refused", blocked, owner);
      return failure("invalid_prompt", "That prompt can't be used here. Describe a different scene and try again.");
    }

    const presetSlug = typeof body?.presetSlug === "string" && body.presetSlug ? body.presetSlug : null;
    const remixOf = typeof body?.remixOf === "string" && UUID.test(body.remixOf) ? body.remixOf : null;
    // The name is shown next to the video, so it goes through the same gate.
    const givenName = cleanName(body?.creatorName);
    const creatorName = blockedReason(givenName) ? "anon" : givenName;

    let stylePrompt = "";
    if (presetSlug) {
      const { data: preset } = await admin()
        .from("presets")
        .select("slug,style_prompt")
        .eq("slug", presetSlug)
        .maybeSingle();
      stylePrompt = (preset?.style_prompt as string | undefined) ?? "";
    }

    const config = configForDuration(body?.durationSec);
    const cost = costOf(config);

    // Every limit is checked and the row reserved in one locked database step.
    const { data: claim, error: claimError } = await admin().rpc("claim_generation", {
      p_owner: owner,
      p_creator: creatorName,
      p_prompt: prompt,
      p_preset: presetSlug,
      p_remix: remixOf,
      p_model: config.label,
      p_duration: Math.round(config.durationSec),
      p_cost: cost,
      p_endpoint: config.endpoint,
    });
    if (claimError || !claim) {
      console.error("claim_generation failed", claimError?.message);
      return failure("provider", "The video could not be started. Try again.");
    }

    const quota = { used: Number(claim.used ?? 0), limit: Number(claim.limit ?? 0) };
    if (claim.code !== "ok") {
      const code = claim.code as ErrorCode;
      const message =
        code === "quota_user"
          ? `You have used all ${quota.limit} of your videos.`
          : code === "budget_global"
            ? "The shared generation budget for today is spent."
            : "Video generation is paused.";
      return failure(code, message, quota);
    }

    const id = claim.id as string;
    const modelPrompt = stylePrompt ? `${prompt}\n\nVisual style: ${stylePrompt}` : prompt;
    const webhookUrl =
      `${projectUrl()}/functions/v1/fal-webhook?id=${id}&token=${encodeURIComponent(env("WEBHOOK_SECRET"))}`;

    try {
      const sent = await submit(config, modelPrompt, webhookUrl);
      const { error: updateError } = await admin()
        .from("videos")
        .update({
          fal_request_id: sent.requestId,
          fal_status_url: sent.statusUrl,
          fal_response_url: sent.responseUrl,
        })
        .eq("id", id);
      if (updateError) console.error("could not store the provider request", updateError.message);
    } catch (err) {
      console.error("provider submit failed", (err as Error).message);
      await markFailed(id, "The video model did not accept the request.");
      return failure("provider", "The video model did not accept the request. Try again.", {
        used: Math.max(quota.used - 1, 0),
        limit: quota.limit,
      });
    }

    const video = await publicRow(id);
    if (!video) return failure("provider", "The video was started but could not be read back.");
    return json({ video, quota });
  } catch (err) {
    console.error("generate-video crashed", (err as Error).message);
    return failure("provider", "Something went wrong starting the video. Try again.");
  }
});
