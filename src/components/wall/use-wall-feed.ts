"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { VIDEO_COLUMNS, type VideoRow } from "@/lib/supavid/types";

/** Newest community rows kept in memory. The wall shows at most 6; the rest absorb churn. */
const FEED_LIMIT = 30;
const SEED_LIMIT = 12;
const RETRY_MS = 10_000;
const FULL_REFRESH_MS = 60_000;
const COUNTS_REFRESH_MS = 30_000;
const COUNTS_DEBOUNCE_MS = 800;

const COLUMN_KEYS = VIDEO_COLUMNS.split(",") as Array<keyof VideoRow>;

export interface WallCounts {
  /** Community videos that finished today (local time of the wall). */
  madeToday: number;
  /** Videos currently generating, community-wide. */
  generating: number;
}

export interface WallFeed {
  /** Community videos, generating and ready, newest first. */
  items: VideoRow[];
  /** Ready staff picks, used only in `?pickers=1` mode. */
  seeds: VideoRow[];
  /** false while the videos table cannot be read; the wall keeps retrying. */
  available: boolean;
  /** true once the first read finished, successfully or not. */
  loaded: boolean;
  /** null when the counts could not be read: the wall hides the line instead of showing a wrong number. */
  counts: WallCounts | null;
}

const INITIAL: WallFeed = { items: [], seeds: [], available: true, loaded: false, counts: null };

/** Keep only the public contract columns, whatever Realtime sends. */
function toRow(raw: Record<string, unknown>): VideoRow {
  const row: Record<string, unknown> = {};
  for (const key of COLUMN_KEYS) row[key] = raw[key];
  return row as unknown as VideoRow;
}

function newestFirst(a: VideoRow, b: VideoRow): number {
  return b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);
}

function isVisible(raw: Record<string, unknown>): boolean {
  if (raw.hidden === true) return false;
  return raw.status === "ready" || raw.status === "generating";
}

/**
 * Live feed for the projector wall. Built to run for hours unattended: bounded lists, a full
 * resync every minute, Realtime reconnects with backoff, and quiet retries while the table is
 * unavailable.
 */
export function useWallFeed(): WallFeed {
  const [feed, setFeed] = useState<WallFeed>(INITIAL);

  useEffect(() => {
    const supabase = getSupabase();
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let countsTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let available = true;

    async function loadVideos() {
      const [community, picks] = await Promise.all([
        supabase
          .from("videos")
          .select(VIDEO_COLUMNS)
          .eq("is_seed", false)
          .in("status", ["ready", "generating"])
          .order("created_at", { ascending: false })
          .limit(FEED_LIMIT),
        supabase
          .from("videos")
          .select(VIDEO_COLUMNS)
          .eq("is_seed", true)
          .eq("status", "ready")
          .order("created_at", { ascending: false })
          .limit(SEED_LIMIT),
      ]);
      if (cancelled) return;
      if (community.error) {
        available = false;
        setFeed((prev) => ({ ...prev, available: false, loaded: true }));
        return;
      }
      available = true;
      const items = (community.data as unknown as VideoRow[]) ?? [];
      const seeds = picks.error ? [] : ((picks.data as unknown as VideoRow[]) ?? []);
      setFeed((prev) => ({ ...prev, items, seeds, available: true, loaded: true }));
    }

    async function loadCounts() {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const [today, generating] = await Promise.all([
        supabase
          .from("videos")
          .select("id", { count: "exact", head: true })
          .eq("is_seed", false)
          .eq("status", "ready")
          .gte("created_at", startOfDay.toISOString()),
        supabase
          .from("videos")
          .select("id", { count: "exact", head: true })
          .eq("status", "generating"),
      ]);
      if (cancelled) return;
      const ok =
        !today.error && !generating.error && today.count != null && generating.count != null;
      setFeed((prev) => ({
        ...prev,
        counts: ok ? { madeToday: today.count ?? 0, generating: generating.count ?? 0 } : null,
      }));
    }

    function scheduleCounts() {
      if (countsTimer) return;
      countsTimer = setTimeout(() => {
        countsTimer = null;
        void loadCounts();
      }, COUNTS_DEBOUNCE_MS);
    }

    function applyChange(payload: RealtimePostgresChangesPayload<Record<string, unknown>>) {
      scheduleCounts();

      if (payload.eventType === "DELETE") {
        const id = (payload.old as Record<string, unknown>)?.id;
        if (typeof id !== "string") return;
        setFeed((prev) => ({
          ...prev,
          items: prev.items.filter((v) => v.id !== id),
          seeds: prev.seeds.filter((v) => v.id !== id),
        }));
        return;
      }

      const raw = payload.new as Record<string, unknown>;
      if (typeof raw?.id !== "string") return;
      const row = toRow(raw);
      const keep = isVisible(raw);

      setFeed((prev) => {
        if (row.is_seed) {
          const seeds = keep
            ? prev.seeds.map((v) => (v.id === row.id ? row : v))
            : prev.seeds.filter((v) => v.id !== row.id);
          return { ...prev, seeds };
        }
        const rest = prev.items.filter((v) => v.id !== row.id);
        const items = keep ? [row, ...rest].sort(newestFirst).slice(0, FEED_LIMIT) : rest;
        return { ...prev, items };
      });
    }

    function scheduleReconnect() {
      if (cancelled || reconnectTimer) return;
      const delay = Math.min(30_000, 2_000 * 2 ** attempt);
      attempt += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
      const stale = channel;
      channel = null;
      if (stale) void supabase.removeChannel(stale);
    }

    function connect() {
      if (cancelled) return;
      const current = supabase
        .channel(`wall-videos-${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "videos" },
          applyChange,
        )
        .subscribe((status) => {
          if (cancelled || channel !== current) return;
          if (status === "SUBSCRIBED") {
            attempt = 0;
            // Resync after every (re)connect so nothing missed while offline stays missing.
            void loadVideos();
            void loadCounts();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            scheduleReconnect();
          }
        });
      channel = current;
    }

    void loadVideos();
    void loadCounts();
    connect();

    let ticks = 0;
    const heartbeat = setInterval(() => {
      ticks += 1;
      const fullRefreshDue = (ticks * RETRY_MS) % FULL_REFRESH_MS === 0;
      if (!available || fullRefreshDue) void loadVideos();
      if ((ticks * RETRY_MS) % COUNTS_REFRESH_MS === 0) void loadCounts();
    }, RETRY_MS);

    return () => {
      cancelled = true;
      clearInterval(heartbeat);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (countsTimer) clearTimeout(countsTimer);
      if (channel) void supabase.removeChannel(channel);
      channel = null;
    };
  }, []);

  return feed;
}
