/** FROZEN contracts shared by the database, the Edge Functions and the UI. */

export type VideoStatus = "generating" | "ready" | "failed";

/** Row of public.videos (the columns the browser may read). */
export interface VideoRow {
  id: string;
  created_at: string;
  owner_id: string | null;
  creator_name: string;
  prompt: string;
  preset_slug: string | null;
  status: VideoStatus;
  model: string;
  duration_sec: number;
  /** Path inside the public `videos` bucket, e.g. `gen/<id>.mp4` or `seed/<slug>.mp4`. Null until ready. */
  video_path: string | null;
  /** Path inside the public `videos` bucket, or null (the player then shows the first frame). */
  poster_path: string | null;
  error: string | null;
  likes: number;
  /** true for the curated videos that ship with the app. */
  is_seed: boolean;
  remix_of: string | null;
}

/** Row of public.presets: a visual style a prompt can be rendered in. */
export interface PresetRow {
  slug: string;
  name: string;
  category: string;
  summary: string;
  sample_prompt: string;
  video_path: string | null;
  poster_path: string | null;
  sort: number;
}

/** POST functions/v1/generate-video (requires the visitor's anonymous session JWT). */
export interface GenerateRequest {
  prompt: string;
  presetSlug?: string | null;
  remixOf?: string | null;
  creatorName?: string | null;
  /** Whole seconds, DURATION_MIN to DURATION_MAX. */
  durationSec?: number;
}

export const DURATION_MIN = 4;
export const DURATION_MAX = 15;
export const DURATION_DEFAULT = 8;

export interface Quota {
  used: number;
  limit: number;
}

export interface GenerateResponse {
  video: VideoRow;
  quota: Quota;
}

export type GenerateErrorCode =
  | "invalid_prompt"
  | "quota_user"
  | "budget_global"
  | "paused"
  | "provider"
  | "unauthorized";

/** Body of every non-2xx answer from the Edge Functions. */
export interface FunctionError {
  error: string;
  code: GenerateErrorCode;
  quota?: Quota;
}

/** POST functions/v1/sync-video — asks the server to check the provider for a video still generating. */
export interface SyncRequest {
  id: string;
}
export interface SyncResponse {
  video: VideoRow;
}

/** RPC public.quota_status() -> Quota for the calling visitor. RPC public.toggle_like(p_video_id uuid) -> { liked: boolean, likes: number }. */
export interface ToggleLikeResult {
  liked: boolean;
  likes: number;
}

export const PROMPT_MIN = 8;
export const PROMPT_MAX = 400;
export const VIDEO_COLUMNS =
  "id,created_at,owner_id,creator_name,prompt,preset_slug,status,model,duration_sec,video_path,poster_path,error,likes,is_seed,remix_of";
