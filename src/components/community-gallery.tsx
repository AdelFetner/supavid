"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { VideoDialog } from "@/components/supavid/video-dialog";
import { VideoTile, VideoTileSkeleton } from "@/components/supavid/video-tile";
import { ensureSession, getSupabase } from "@/lib/supabase/client";
import { setLiked, setRemix, useLikedIds } from "@/lib/supavid/composer-store";
import { creatorLabel } from "@/lib/supavid/format";
import { VIDEO_COLUMNS, type ToggleLikeResult, type VideoRow } from "@/lib/supavid/types";
import { usePresets } from "@/lib/supavid/use-presets";

const PAGE_SIZE = 24;

type Filter = "all" | "community" | "staff";

const GRID =
  "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";
const PANEL =
  "flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-14 text-center";

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: "all", label: "All" },
  { value: "community", label: "Community" },
  { value: "staff", label: "Staff picks" },
];

function inFilter(video: VideoRow, filter: Filter): boolean {
  if (video.status === "failed") return false;
  if (filter === "community") return !video.is_seed;
  if (filter === "staff") return video.is_seed;
  return true;
}

/** Newest first, with the id as a tie-break so rows inserted together keep a stable order. */
function byNewest(a: VideoRow, b: VideoRow): number {
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

function mergeRows(current: VideoRow[], incoming: VideoRow[]): VideoRow[] {
  const known = new Set(current.map((row) => row.id));
  return [...current, ...incoming.filter((row) => !known.has(row.id))];
}

async function fetchPage(filter: Filter, offset: number) {
  let query = getSupabase()
    .from("videos")
    .select(VIDEO_COLUMNS)
    .in("status", ["ready", "generating"])
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    // One extra row tells us whether another page exists.
    .range(offset, offset + PAGE_SIZE);
  if (filter === "community") query = query.eq("is_seed", false);
  if (filter === "staff") query = query.eq("is_seed", true);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as unknown as VideoRow[];
  return { rows: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

function GalleryFeed({
  filter,
  onRetry,
  onShowAll,
}: {
  filter: Filter;
  onRetry: () => void;
  onShowAll: () => void;
}) {
  const presets = usePresets();
  const likedIds = useLikedIds();
  const liked = useMemo(() => new Set(likedIds.split(",").filter(Boolean)), [likedIds]);
  const styleNames = useMemo(
    () => new Map(presets.map((preset) => [preset.slug, preset.name])),
    [presets]
  );

  const [rows, setRows] = useState<VideoRow[]>([]);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  // 0 until the first page arrives in the browser: the clock is never read while prerendering.
  const [now, setNow] = useState(0);

  const hasMoreRef = useRef(false);
  const likesInFlight = useRef(new Set<string>());
  const remixAfterClose = useRef<VideoRow | null>(null);

  // First page, then live changes: new rows on top, updates in place, failed rows dropped.
  useEffect(() => {
    let alive = true;
    const supabase = getSupabase();

    fetchPage(filter, 0)
      .then((page) => {
        if (!alive) return;
        hasMoreRef.current = page.hasMore;
        setHasMore(page.hasMore);
        setRows((current) => mergeRows(current, page.rows).sort(byNewest));
        setNow(Date.now());
        setPhase("ready");
      })
      .catch(() => {
        if (alive) setPhase("error");
      });

    const channel = supabase
      // A unique topic per mount: a remount must never pick up a channel that is closing.
      .channel(`supavid-gallery-${filter}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "videos" }, (payload) => {
        if (payload.eventType === "DELETE") {
          const removedId = (payload.old as Partial<VideoRow>).id;
          if (removedId) setRows((current) => current.filter((row) => row.id !== removedId));
          return;
        }
        const next = payload.new as VideoRow;
        if (!next?.id) return;
        setRows((current) => {
          const index = current.findIndex((row) => row.id === next.id);
          if (!inFilter(next, filter)) {
            return index === -1 ? current : current.filter((row) => row.id !== next.id);
          }
          if (index !== -1) {
            const copy = current.slice();
            copy[index] = { ...current[index], ...next };
            return copy;
          }
          // Unknown row: show it only if it belongs inside the part of the list already loaded.
          const oldest = current[current.length - 1];
          const belongs =
            payload.eventType === "INSERT" ||
            !hasMoreRef.current ||
            !oldest ||
            next.created_at >= oldest.created_at;
          return belongs ? [next, ...current].sort(byNewest) : current;
        });
      })
      .subscribe();

    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [filter]);

  // Keeps "3 min. ago" honest while the page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    setNotice(null);
    try {
      const page = await fetchPage(filter, rows.length);
      hasMoreRef.current = page.hasMore;
      setHasMore(page.hasMore);
      setRows((current) => mergeRows(current, page.rows));
    } catch {
      setNotice("More videos didn't load. Check your connection and press Load more again.");
    } finally {
      setLoadingMore(false);
    }
  }, [filter, rows.length]);

  const patchLikes = useCallback((id: string, change: (likes: number) => number) => {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, likes: Math.max(0, change(row.likes)) } : row))
    );
  }, []);

  const toggleLike = useCallback(
    async (video: VideoRow) => {
      if (likesInFlight.current.has(video.id)) return;
      likesInFlight.current.add(video.id);
      const wasLiked = liked.has(video.id);
      const step = wasLiked ? -1 : 1;
      // Optimistic: the heart and the count move now, the server answer settles them.
      setLiked(video.id, !wasLiked);
      patchLikes(video.id, (likes) => likes + step);
      setNotice(null);
      try {
        const userId = await ensureSession();
        if (!userId) throw new Error("no session");
        const { data, error } = await getSupabase().rpc("toggle_like", { p_video_id: video.id });
        if (error) throw error;
        const result = (Array.isArray(data) ? data[0] : data) as ToggleLikeResult | null;
        if (result && typeof result.likes === "number") {
          setLiked(video.id, Boolean(result.liked));
          patchLikes(video.id, () => result.likes);
        }
      } catch {
        setLiked(video.id, wasLiked);
        patchLikes(video.id, (likes) => likes - step);
        setNotice("Your like wasn't saved. Check your connection and try again.");
      } finally {
        likesInFlight.current.delete(video.id);
      }
    },
    [liked, patchLikes]
  );

  const sendToComposer = useCallback((video: VideoRow) => {
    setRemix({
      prompt: video.prompt,
      presetSlug: video.preset_slug,
      remixOf: video.id,
      creatorName: creatorLabel(video),
    });
  }, []);

  const selected = rows.find((row) => row.id === selectedId) ?? null;

  if (phase === "loading") {
    return (
      <div className={GRID} role="status" aria-label="Loading videos">
        {Array.from({ length: 12 }, (_, index) => (
          <VideoTileSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className={PANEL} role="alert">
        <p className="font-heading text-base font-semibold text-foreground">
          The gallery didn&apos;t load
        </p>
        <p className="max-w-[48ch] text-sm text-muted-foreground">
          The videos couldn&apos;t be fetched. Check your connection, then load the gallery again.
        </p>
        <Button type="button" variant="outline" onClick={onRetry}>
          Load the gallery again
        </Button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className={PANEL}>
        <p className="font-heading text-base font-semibold text-foreground">
          {filter === "staff" ? "No staff picks yet" : "No videos here yet"}
        </p>
        <p className="max-w-[48ch] text-sm text-muted-foreground">
          {filter === "staff"
            ? "Staff picks haven't been published. Videos made by visitors are under All."
            : "Describe a scene in the composer above and your video will be the first one here."}
        </p>
        {filter === "staff" ? (
          <Button type="button" variant="outline" onClick={onShowAll}>
            Show all videos
          </Button>
        ) : (
          <Button nativeButton={false} variant="outline" render={<a href="#create" />}>
            Make a video
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      <p role="alert" className="min-h-5 text-sm text-red-300">
        {notice}
      </p>

      <div className={GRID}>
        {rows.map((video) => (
          <VideoTile
            key={video.id}
            video={video}
            styleName={video.preset_slug ? (styleNames.get(video.preset_slug) ?? null) : null}
            liked={liked.has(video.id)}
            now={now}
            onOpen={() => {
              setSelectedId(video.id);
              setDialogOpen(true);
            }}
            onLike={() => void toggleLike(video)}
            onRemix={() => sendToComposer(video)}
          />
        ))}
      </div>

      {hasMore ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-busy={loadingMore}
            onClick={() => {
              if (!loadingMore) void loadMore();
            }}
          >
            {loadingMore ? "Loading more…" : "Load more"}
          </Button>
        </div>
      ) : null}

      <VideoDialog
        video={selected}
        open={dialogOpen}
        styleName={
          selected?.preset_slug ? (styleNames.get(selected.preset_slug) ?? null) : null
        }
        liked={selected ? liked.has(selected.id) : false}
        now={now}
        onOpenChange={setDialogOpen}
        onClosed={() => {
          // Remix waits for the dialog to finish closing, so focus and scroll land on the composer.
          const pending = remixAfterClose.current;
          remixAfterClose.current = null;
          if (pending) sendToComposer(pending);
        }}
        onLike={() => {
          if (selected) void toggleLike(selected);
        }}
        onRemix={() => {
          remixAfterClose.current = selected;
          setDialogOpen(false);
        }}
      />
    </>
  );
}

/** Everything visitors have generated, newest first and live. */
export function CommunityGallery() {
  const [filter, setFilter] = useState<Filter>("all");
  const [attempt, setAttempt] = useState(0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-heading text-xl font-bold tracking-[-0.03em] text-foreground sm:text-2xl">
            Made here, live
          </h2>
          <p className="max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
            Every video visitors generate lands here as it renders. Hover or tap one to preview it,
            then remix the prompt into your own.
          </p>
        </div>
        <div role="group" aria-label="Filter videos" className="flex gap-1">
          {FILTERS.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={filter === option.value ? "secondary" : "ghost"}
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className="h-11 px-3.5 sm:h-8 pointer-coarse:sm:h-11"
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      <GalleryFeed
        key={`${filter}:${attempt}`}
        filter={filter}
        onRetry={() => setAttempt((value) => value + 1)}
        onShowAll={() => setFilter("all")}
      />
    </div>
  );
}

export default CommunityGallery;
