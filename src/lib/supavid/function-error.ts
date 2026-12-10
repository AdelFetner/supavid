import type { FunctionError, GenerateErrorCode } from "@/lib/supavid/types";

const CODES: GenerateErrorCode[] = [
  "invalid_prompt",
  "quota_user",
  "budget_global",
  "paused",
  "provider",
  "unauthorized",
];

/** supabase-js puts the body of a non-2xx Edge Function answer on `error.context` (a Response). */
export async function readFunctionError(error: unknown): Promise<FunctionError> {
  const context = (error as { context?: unknown } | null)?.context;
  if (typeof Response !== "undefined" && context instanceof Response) {
    try {
      const body = (await context.clone().json()) as Partial<FunctionError> | null;
      if (body && typeof body.code === "string" && CODES.includes(body.code)) {
        return {
          error: typeof body.error === "string" ? body.error : "",
          code: body.code,
          quota: body.quota,
        };
      }
    } catch {
      // Not JSON: fall through to the status-based guess below.
    }
    if (context.status === 401 || context.status === 403) {
      return { error: "", code: "unauthorized" };
    }
  }
  return { error: (error as Error | null)?.message ?? "", code: "provider" };
}

/** One clear sentence per failure, written for the person making the video. */
export function explainFunctionError(failure: FunctionError): string {
  switch (failure.code) {
    case "invalid_prompt":
      return failure.error || "That prompt can't be used. Describe the scene in a sentence or two and try again.";
    case "quota_user":
      return failure.quota
        ? `You've used all ${failure.quota.limit} of your videos. Remix ideas are still saved in the gallery for others to watch.`
        : "You've used all of your videos for this demo.";
    case "budget_global":
      return "Today's shared generation budget is spent. The gallery stays open; new videos can be made again tomorrow.";
    case "paused":
      return "Video generation is paused right now. The gallery is still live.";
    case "unauthorized":
      return "Your browser session couldn't be started. Reload the page and try again.";
    case "provider":
    default:
      return "The video model didn't accept the request. Wait a moment and try again; nothing was counted against your limit.";
  }
}
