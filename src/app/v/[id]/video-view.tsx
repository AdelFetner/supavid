"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { VideoActions } from "@/components/supavid/video-actions";
import { Button } from "@/components/ui/button";
import { ensureSession, getSupabase } from "@/lib/supabase/client";
import { setLiked, setRemix, useLikedIds } from "@/lib/supavid/composer-store";
import { creatorLabel, relativeTime } from "@/lib/supavid/format";
import { mediaUrl } from "@/lib/supavid/media";
import { VIDEO_COLUMNS, type ToggleLikeResult, type VideoRow } from "@/lib/supavid/types";

const CLOCK_STEP = 30_000;
function subscribeClock(onChange: () => void) {
  const timer = window.setInterval(onChange, CLOCK_STEP);
  return () => window.clearInterval(timer);
}
function clockSnapshot() {
  return Math.floor(Date.now() / CLOCK_STEP) * CLOCK_STEP;
}

/** Waits for the composer on the home page to mount, then hands it the remix draft. */
function handOffRemix(draft: Parameters<typeof setRemix>[0]) {
  const started = performance.now();
  const tick = () => {
    if (document.getElementById("create")) {
      // One more frame so the composer's effects have subscribed.
      window.setTimeout(() => setRemix(draft), 120);
      return;
    }
    if (performance.now() - started < 5000) window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

export function VideoView({ initial, styleName }: { initial: VideoRow; styleName: string | null }) {
  const router = useRouter();
  const [video, setVideo] = useState<VideoRow>(initial);
  // Relative time is computed on the client only (server snapshot is 0), so markup matches on hydration.
  const now = useSyncExternalStore(subscribeClock, clockSnapshot, () => 0);
  const likedIds = useLikedIds();
  const liked = useMemo(() => likedIds.split(",").includes(video.id), [likedIds, video.id]);

  // Live updates: status changes while generating, and likes from other visitors.
  useEffect(() => {
    const supabase = getSupabase();
    const channel = supabase
      .channel(`supavid-share-${video.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "videos", filter: `id=eq.${video.id}` },
        (payload) => setVideo((current) => ({ ...current, ...(payload.new as Partial<VideoRow>) }))
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [video.id]);

  // Fallback while generating, in case a Realtime event is missed.
  const generating = video.status === "generating";
  useEffect(() => {
    if (!generating) return;
    const timer = window.setInterval(async () => {
      const { data } = await getSupabase().from("videos").select(VIDEO_COLUMNS).eq("id", video.id).maybeSingle();
      if (data) setVideo(data as unknown as VideoRow);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [generating, video.id]);

  const toggleLike = useCallback(async () => {
    const wasLiked = liked;
    setLiked(video.id, !wasLiked);
    setVideo((current) => ({ ...current, likes: Math.max(0, current.likes + (wasLiked ? -1 : 1)) }));
    try {
      const userId = await ensureSession();
      if (!userId) throw new Error("no session");
      const { data, error } = await getSupabase().rpc("toggle_like", { p_video_id: video.id });
      if (error || !data) throw error ?? new Error("no result");
      const result = (Array.isArray(data) ? data[0] : data) as ToggleLikeResult;
      setLiked(video.id, Boolean(result.liked));
      setVideo((current) => ({ ...current, likes: result.likes }));
    } catch {
      setLiked(video.id, wasLiked);
      setVideo((current) => ({ ...current, likes: Math.max(0, current.likes + (wasLiked ? 1 : -1)) }));
    }
  }, [liked, video.id]);

  const remix = useCallback(() => {
    const draft = {
      prompt: video.prompt,
      presetSlug: video.preset_slug,
      remixOf: video.id,
      creatorName: video.creator_name,
    };
    router.push(video.preset_slug ? `/?preset=${encodeURIComponent(video.preset_slug)}#create` : "/#create");
    handOffRemix(draft);
  }, [router, video]);

  const url = mediaUrl(video.video_path);
  const poster = mediaUrl(video.poster_path);
  const makeYourOwn = video.preset_slug ? `/?preset=${encodeURIComponent(video.preset_slug)}#create` : "/#create";
  const meta = [styleName, relativeTime(video.created_at, now)].filter(Boolean).join(", ");

  return (
    <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:gap-12">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/[0.1] bg-black shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]">
        {video.status === "ready" && url ? (
          <video
            key={url}
            src={url}
            poster={poster ?? undefined}
            controls
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={`Video: ${video.prompt}`}
            className="absolute inset-0 size-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            {generating ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-8 animate-spin rounded-full border-2 border-white/15 border-t-primary motion-reduce:animate-none"
                />
                <p className="text-sm font-medium text-foreground">Generating this video</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  It usually takes a minute or two. This page updates by itself when it is ready.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">This video could not be generated.</p>
            )}
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-6 md:pt-2">
        <div className="flex flex-col gap-2">
          <h1 className="font-heading text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            Video by {creatorLabel(video)}
          </h1>
          <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
            {generating ? "Generating now" : meta}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xs font-medium text-muted-foreground">Prompt</h2>
          <p className="max-w-[64ch] text-base leading-relaxed break-words text-foreground">{video.prompt}</p>
        </div>

        <VideoActions
          likes={video.likes}
          liked={liked}
          onLike={() => void toggleLike()}
          onRemix={remix}
          shareId={video.id}
          sharePrompt={video.prompt}
          size="default"
          className="-ml-2"
        />

        <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-6">
          <Button size="lg" className="h-11 rounded-xl px-5" nativeButton={false} render={<Link href={makeYourOwn} />}>
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            Make your own video
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="h-11 rounded-xl px-5"
            nativeButton={false}
            render={<Link href="/#gallery" />}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Back to the gallery
          </Button>
        </div>
      </div>
    </div>
  );
}
