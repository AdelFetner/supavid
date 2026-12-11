import { env } from "./http.ts";

// Model settings come from function secrets so the model can be swapped without a redeploy.
export interface FalConfig {
  endpoint: string;
  label: string;
  durationSec: number;
  resolution: string;
  pricePerSec: number;
  audio: boolean;
  extra: Record<string, unknown>;
}

export function falConfig(): FalConfig {
  let extra: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(env("FAL_EXTRA_INPUT", "{}"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) extra = parsed;
  } catch {
    extra = {};
  }
  const durationSec = Number(env("FAL_DURATION_SEC", "4"));
  const pricePerSec = Number(env("FAL_PRICE_PER_SEC", "0.05"));
  return {
    endpoint: env("FAL_ENDPOINT", "fal-ai/veo3.1/lite"),
    label: env("FAL_MODEL_LABEL", "Veo 3.1 Lite"),
    durationSec: Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 4,
    resolution: env("FAL_RESOLUTION", "720p"),
    pricePerSec: Number.isFinite(pricePerSec) && pricePerSec >= 0 ? pricePerSec : 0.05,
    audio: env("FAL_AUDIO", "true") !== "false",
    extra,
  };
}

export const DURATION_MIN = 4;
export const DURATION_MAX = 15;
const VEO_DURATIONS = [4, 6, 8];

/**
 * The visitor picks any whole length from 4 to 15 s. Veo 3.1 Lite renders 4, 6 and 8 s;
 * every other length goes to Kling 3.0, which takes any length up to 15 s.
 * With no length given, the secrets decide (the original behaviour).
 */
export function configForDuration(requested: unknown): FalConfig {
  const base = falConfig();
  const n = typeof requested === "number" ? Math.round(requested) : NaN;
  if (!Number.isFinite(n)) return base;
  const durationSec = Math.min(DURATION_MAX, Math.max(DURATION_MIN, n));
  if (VEO_DURATIONS.includes(durationSec) && base.endpoint.includes("veo")) {
    return { ...base, durationSec };
  }
  return {
    ...base,
    endpoint: env("FAL_LONG_ENDPOINT", "fal-ai/kling-video/v3/standard/text-to-video"),
    label: env("FAL_LONG_LABEL", "Kling 3.0"),
    pricePerSec: Number(env("FAL_LONG_PRICE_PER_SEC", "0.14")) || 0.14,
    durationSec,
    extra: {},
  };
}

export function costOf(config: FalConfig): number {
  return Math.round(config.durationSec * config.pricePerSec * 10_000) / 10_000;
}

/** Each model family names its inputs differently. Always vertical. */
export function buildInput(config: FalConfig, prompt: string): Record<string, unknown> {
  const id = config.endpoint.toLowerCase();
  let input: Record<string, unknown>;
  if (id.includes("veo")) {
    input = {
      prompt,
      aspect_ratio: "9:16",
      duration: `${config.durationSec}s`,
      resolution: config.resolution,
      generate_audio: config.audio,
    };
  } else if (id.includes("kling")) {
    input = {
      prompt,
      aspect_ratio: "9:16",
      duration: String(config.durationSec),
      generate_audio: config.audio,
    };
  } else if (id.includes("wan")) {
    input = {
      prompt,
      aspect_ratio: "9:16",
      duration: config.durationSec,
      resolution: config.resolution,
      audio: config.audio,
    };
  } else if (id.includes("ltx")) {
    input = {
      prompt,
      aspect_ratio: "9:16",
      duration: config.durationSec,
      resolution: config.resolution,
      generate_audio: config.audio,
    };
  } else {
    input = { prompt, aspect_ratio: "9:16", duration: config.durationSec, resolution: config.resolution };
  }
  return { ...input, ...config.extra };
}

function authHeaders(): Record<string, string> {
  const key = env("FAL_KEY");
  if (!key) throw new Error("FAL_KEY is not set");
  return { Authorization: `Key ${key}`, "Content-Type": "application/json" };
}

export interface FalSubmission {
  requestId: string;
  statusUrl: string;
  responseUrl: string;
}

export async function submit(config: FalConfig, prompt: string, webhookUrl: string): Promise<FalSubmission> {
  const url = `https://queue.fal.run/${config.endpoint}?fal_webhook=${encodeURIComponent(webhookUrl)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(buildInput(config, prompt)),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`fal submit ${res.status}: ${text.slice(0, 300)}`);
  const body = JSON.parse(text) as { request_id?: string; status_url?: string; response_url?: string };
  if (!body.request_id) throw new Error("fal submit: no request_id in the answer");
  const base = `https://queue.fal.run/${config.endpoint}/requests/${body.request_id}`;
  return {
    requestId: body.request_id,
    statusUrl: body.status_url ?? `${base}/status`,
    responseUrl: body.response_url ?? base,
  };
}

export type FalProgress =
  | { state: "pending" }
  | { state: "done"; videoUrl: string }
  | { state: "error"; detail: string };

/** Asks the provider where a request stands. Used when the webhook has not arrived. */
export async function progress(statusUrl: string, responseUrl: string): Promise<FalProgress> {
  const statusRes = await fetch(statusUrl, { headers: authHeaders() });
  if (!statusRes.ok) {
    await statusRes.body?.cancel();
    return { state: "pending" };
  }
  const status = (await statusRes.json()) as { status?: string };
  if (status.status !== "COMPLETED") return { state: "pending" };

  const res = await fetch(responseUrl, { headers: authHeaders() });
  const text = await res.text();
  if (!res.ok) return { state: "error", detail: text.slice(0, 500) };
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return { state: "error", detail: "The provider answer was not JSON." };
  }
  const videoUrl = videoUrlOf(body);
  return videoUrl ? { state: "done", videoUrl } : { state: "error", detail: text.slice(0, 500) };
}

/** Finds the video URL in a model result, whatever shape the model uses. */
export function videoUrlOf(result: unknown): string | null {
  if (!result || typeof result !== "object") return null;
  const r = result as { video?: { url?: unknown } | unknown; videos?: Array<{ url?: unknown }> };
  const single = r.video as { url?: unknown } | string | undefined;
  if (typeof single === "string" && single.startsWith("http")) return single;
  if (single && typeof single === "object" && typeof single.url === "string") return single.url;
  const first = Array.isArray(r.videos) ? r.videos[0] : undefined;
  if (first && typeof first.url === "string") return first.url;
  return null;
}

/** A sentence for the person who wrote the prompt. The raw provider detail stays in the logs. */
export function friendlyError(detail: string): string {
  const d = detail.toLowerCase();
  if (d.includes("content_policy") || d.includes("safety") || d.includes("prohibited") || d.includes("sensitive")) {
    return "The video model declined this prompt. Describe the scene differently and try again.";
  }
  return "The video model could not render this one. Try again with a different prompt.";
}
