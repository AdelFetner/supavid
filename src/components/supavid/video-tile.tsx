"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle, Play } from "lucide-react";
import { VideoActions } from "@/components/supavid/video-actions";
import { MediaPlaceholder, SafeImg } from "@/components/ui/media-placeholder";
import { creatorLabel, relativeTime } from "@/lib/supavid/format";
import { mediaUrl } from "@/lib/supavid/media";
import { claimPlayback, releasePlayback } from "@/lib/supavid/playback";
import type { VideoRow } from "@/lib/supavid/types";
import { cn } from "@/lib/utils";

const FRAME =
  "relative block aspect-[9/16] w-full overflow-hidden rounded-xl border border-white/[0.1] bg-surface-recessed";
const PILL =
  "rounded-md border border-white/[0.14] bg-[#090b10]/86 px-1.5 py-0.5 text-[11px] leading-4 text-foreground";

/** Prompts longer than this get a "More" toggle; shorter ones fit in the two clamped lines. */
const CLAMP_HINT = 64;

function matches(query: string): boolean {
  return typeof window !== "undefined" && window.matchMedia(query).matches;
}

export function VideoTile({
  video,
  styleName,
  liked,
  now,
  onOpen,
  onLike,
  onRemix,
}: {
  video: VideoRow;
  styleName: string | null;
  liked: boolean;
  now: number;
  onOpen: () => void;
  onLike: () => void;
  onRemix: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const promptId = useId();

  // `seen`: the tile has been on screen. `loaded`: the visitor asked for the video itself.
  const [seen, setSeen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const creator = creatorLabel(video);
  const ready = video.status === "ready";
  const url = ready ? mediaUrl(video.video_path) : null;
  const [posterFailed, setPosterFailed] = useState(false);
  const poster = posterFailed ? null : mediaUrl(video.poster_path);

  // Off-screen tiles never play; a tile only becomes eligible to load once it has been seen.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true);
        else setPlaying(false);
      },
      { threshold: 0.35 }
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (playing) {
      claimPlayback(element);
      element.play().catch(() => {
        // Autoplay refused or the source is still loading: the poster stays up.
      });
    } else {
      element.pause();
    }
  }, [playing, loaded]);

  useEffect(() => {
    const element = videoRef.current;
    return () => {
      if (element) releasePlayback(element);
    };
  }, [loaded]);

  function preview() {
    if (!url || matches("(prefers-reduced-motion: reduce)")) return;
    setLoaded(true);
    setPlaying(true);
  }

  function handleClick() {
    // Touch screens have no hover: the first tap previews in place, the second opens the player.
    if (url && !playing && matches("(hover: none)") && !matches("(prefers-reduced-motion: reduce)")) {
      preview();
      return;
    }
    setPlaying(false);
    onOpen();
  }

  // Without a poster, the first frame stands in for it (metadata only, a few kilobytes).
  const showVideo = Boolean(url) && (loaded || (!poster && seen));

  return (
    <article className="flex min-w-0 flex-col gap-2">
      <div ref={frameRef} className="relative">
        {ready ? (
          <button
            type="button"
            onClick={handleClick}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") preview();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setPlaying(false);
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) preview();
            }}
            onBlur={() => setPlaying(false)}
            aria-label={`Open video by ${creator}`}
            aria-describedby={promptId}
            className={cn(
              FRAME,
              "group/tile cursor-pointer transition-[border-color] duration-150 ease-studio hover:border-primary/70 focus-ring-crisp"
            )}
          >
            {/* Under the media: shows only while the poster and video are missing or loading. */}
            <MediaPlaceholder />
            {poster ? (
              <SafeImg
                src={poster}
                loading="lazy"
                decoding="async"
                onFail={() => setPosterFailed(true)}
                className="absolute inset-0 size-full object-cover"
              />
            ) : null}
            {showVideo && url ? (
              <video
                ref={videoRef}
                src={loaded || poster ? url : `${url}#t=0.1`}
                preload={loaded ? "auto" : "metadata"}
                muted
                loop
                playsInline
                tabIndex={-1}
                aria-hidden="true"
                onPause={() => setPlaying(false)}
                className={cn(
                  "absolute inset-0 size-full object-cover",
                  poster && !playing && "opacity-0"
                )}
              />
            ) : null}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#060709]/85 to-transparent"
            />
            {video.duration_sec > 0 ? (
              <span className={cn(PILL, "pointer-events-none absolute top-2 right-2 font-mono tabular-nums")}>
                {video.duration_sec}s
              </span>
            ) : null}
            <span className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between gap-2">
              {styleName ? <span className={cn(PILL, "truncate")}>{styleName}</span> : <span />}
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-[#090b10]/86 text-foreground transition-opacity duration-150",
                  playing && "opacity-0"
                )}
              >
                <Play className="size-3 translate-x-px fill-current" />
              </span>
            </span>
          </button>
        ) : (
          <div className={cn(FRAME, "flex flex-col items-center justify-center gap-3 px-3 text-center")}>
            <LoaderCircle
              aria-hidden="true"
              className="size-6 animate-spin text-primary motion-reduce:animate-none"
            />
            <p className="text-xs leading-snug text-foreground">{creator} is generating…</p>
            {styleName ? <span className={PILL}>{styleName}</span> : null}
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-[13px] leading-5 font-medium text-foreground">{creator}</p>
          <time
            dateTime={video.created_at}
            className="shrink-0 text-[11px] text-muted-foreground tabular-nums"
          >
            {relativeTime(video.created_at, now)}
          </time>
        </div>
        <p
          id={promptId}
          className={cn(
            "min-h-10 text-[13px] leading-5 break-words text-muted-foreground",
            !expanded && "line-clamp-2"
          )}
        >
          {video.prompt}
        </p>
        <div className="flex min-h-8 items-center justify-between gap-1 pointer-coarse:min-h-10">
          {ready ? (
            <VideoActions
              likes={video.likes}
              liked={liked}
              onLike={onLike}
              onRemix={onRemix}
              className="-ml-2"
            />
          ) : (
            <p className="text-xs text-muted-foreground">Appears here when it is ready</p>
          )}
          {video.prompt.length > CLAMP_HINT ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={promptId}
              onClick={() => setExpanded((value) => !value)}
              className="-mr-1.5 inline-flex min-h-11 shrink-0 items-center rounded-md px-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-ring-crisp sm:min-h-8 pointer-coarse:sm:min-h-11"
            >
              {expanded ? "Less" : "More"}
              <span className="sr-only"> of the prompt</span>
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Same footprint as a loaded tile, so the grid does not move when the videos arrive. */
export function VideoTileSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-2" aria-hidden="true">
      <div className={cn(FRAME, "animate-pulse motion-reduce:animate-none")} />
      <div className="flex flex-col gap-1">
        <div className="h-5 w-2/5 rounded bg-white/[0.06]" />
        <div className="h-10 w-full rounded bg-white/[0.04]" />
        <div className="h-8 w-1/2 rounded bg-white/[0.04] pointer-coarse:h-10" />
      </div>
    </div>
  );
}
