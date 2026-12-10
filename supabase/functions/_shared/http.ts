// Shared HTTP helpers for the Supavid Edge Functions.

export type ErrorCode =
  | "invalid_prompt"
  | "quota_user"
  | "budget_global"
  | "paused"
  | "provider"
  | "unauthorized";

export interface Quota {
  used: number;
  limit: number;
}

export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Max-Age": "86400",
};

export function preflight(): Response {
  return new Response("ok", { headers: corsHeaders });
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const STATUS: Record<ErrorCode, number> = {
  invalid_prompt: 400,
  unauthorized: 401,
  quota_user: 429,
  budget_global: 429,
  paused: 503,
  provider: 502,
};

/** Body shape: { error, code, quota? } — the FunctionError of the client contract. */
export function failure(code: ErrorCode, message: string, quota?: Quota, status?: number): Response {
  return json(quota ? { error: message, code, quota } : { error: message, code }, status ?? STATUS[code]);
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function env(name: string, fallback = ""): string {
  return (Deno.env.get(name) ?? "").trim() || fallback;
}
