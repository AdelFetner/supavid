"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import type { VideoRow } from "@/lib/supavid/types";

const TEAM = "Supavid team";

/** Visitor-made video count, kept current by Realtime inserts. */
export function LiveCounter() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();

    supabase
      .from("videos")
      .select("id", { count: "exact", head: true })
      .eq("is_seed", false)
      .neq("creator_name", TEAM)
      .then(({ count: total }) => {
        if (alive && typeof total === "number") setCount(total);
      });

    const channel = supabase
      .channel(`supavid-counter-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "videos" }, (payload) => {
        const row = payload.new as Partial<VideoRow>;
        if (row.is_seed || row.creator_name === TEAM) return;
        setCount((current) => (current ?? 0) + 1);
      })
      .subscribe();

    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <a
      href="#gallery"
      className="inline-flex h-8 items-center gap-2 rounded-full border border-border-subtle bg-surface-subtle px-3 text-xs text-muted-foreground transition-colors hover:text-foreground focus-ring-crisp"
    >
      <span className="relative flex size-2" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70 motion-reduce:hidden" />
        <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
      </span>
      <span>
        <span className="font-mono font-semibold text-foreground tabular-nums">
          {count ?? "–"}
        </span>{" "}
        videos made by visitors · live
      </span>
    </a>
  );
}
