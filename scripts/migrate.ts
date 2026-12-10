/**
 * Applies supabase/migrations/*.sql in order to the Supavid project and prints a verification summary.
 * Goes through the Supabase Management API, so the target is always SUPABASE_PROJECT_REF.
 * Run: . scripts/ops-env.sh && npx --yes tsx scripts/migrate.ts [name filter, e.g. 0003]
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (run: . scripts/ops-env.sh)`);
  return value;
}

const ref = requireEnv("SUPABASE_PROJECT_REF");
const token = requireEnv("SUPABASE_ACCESS_TOKEN");
const dir = path.resolve("supabase/migrations");

type Row = Record<string, unknown>;

/** fetch with a few retries for dropped connections. Every statement here is safe to repeat. */
async function post(query: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      return await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
    } catch (err) {
      lastError = err;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
  throw lastError;
}

async function run(query: string): Promise<Row[]> {
  const res = await post(query);
  const text = await res.text();
  if (!res.ok) throw new Error(`query failed (${res.status}): ${text.slice(0, 600)}`);
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? (parsed as Row[]) : [];
  } catch {
    return [];
  }
}

async function main() {
  // Refuse to run when the public URL and the project ref disagree.
  const url = process.env.SUPABASE_URL ?? "";
  if (url && !url.includes(ref)) throw new Error("SUPABASE_URL does not belong to SUPABASE_PROJECT_REF");
  console.log("project", ref);

  // Optional filter: `tsx scripts/migrate.ts 0003` applies only the files whose name contains "0003".
  const only = process.argv[2];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql") && (!only || f.includes(only))).sort()) {
    await run(readFileSync(path.join(dir, file), "utf8"));
    console.log("applied", file);
  }

  const tables = await run(`
    SELECT c.relname AS name, c.relrowsecurity AS rls
    FROM pg_class c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
    ORDER BY 1`);
  console.log("tables", tables.map((t) => `${t.name}:rls=${t.rls}`).join(" "));

  const realtime = await run(`
    SELECT tablename FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public'`);
  console.log("realtime", realtime.map((r) => r.tablename).join(","));

  const buckets = await run(`SELECT id, public, file_size_limit FROM storage.buckets`);
  console.log("buckets", buckets.map((b) => `${b.id}:public=${b.public}:limit=${b.file_size_limit}`).join(" "));

  const fns = await run(`
    SELECT proname FROM pg_proc WHERE pronamespace = 'public'::regnamespace ORDER BY 1`);
  console.log("functions", fns.map((f) => f.proname).join(","));

  const cron = await run(`SELECT jobname, schedule FROM cron.job`).catch(() => [] as Row[]);
  console.log("cron", cron.map((c) => `${c.jobname} ${c.schedule}`).join(" | ") || "(none)");

  const anonCols = await run(`
    SELECT table_name, string_agg(column_name, ',' ORDER BY column_name) AS cols
    FROM information_schema.column_privileges
    WHERE grantee = 'anon' AND table_schema = 'public' AND table_name IN ('videos', 'presets')
      AND privilege_type = 'SELECT'
    GROUP BY 1`);
  for (const row of anonCols) console.log("anon can read", row.table_name, "->", row.cols);

  // PostgREST picks up new tables and functions after a schema reload.
  await run(`NOTIFY pgrst, 'reload schema'`);
  console.log("schema cache reload requested");
}

main().catch((err) => {
  console.error((err as Error).message);
  process.exit(1);
});
