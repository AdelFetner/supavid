const PARTS = [
  { name: "Anonymous Auth", detail: "no sign-up, quota per visitor" },
  { name: "Edge Functions", detail: "generate, sync, provider webhook" },
  { name: "Postgres + RLS", detail: "quota and budget in one locked RPC" },
  { name: "Storage", detail: "every video in a public bucket" },
  { name: "Realtime", detail: "the gallery updates as videos render" },
  { name: "pg_cron", detail: "stuck jobs fail after 15 minutes" },
];

/** What Supavid runs on, for the people who ask. */
export function BuiltOnSupabase() {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
        Built on Supabase
      </p>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        {PARTS.map((part) => (
          <li key={part.name} className="flex flex-col gap-0.5 border-l-2 border-emerald-400/60 pl-3">
            <span className="text-sm font-semibold text-foreground">{part.name}</span>
            <span className="text-xs leading-snug text-muted-foreground">{part.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
