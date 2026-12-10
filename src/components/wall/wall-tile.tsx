"use client";

import { useEffect, useRef } from "react";
import { creatorLabel } from "@/lib/supavid/format";
import { mediaUrl } from "@/lib/supavid/media";
import type { VideoRow } from "@/lib/supavid/types";
import { cn } from "@/lib/utils";

let introDone = false;
let introTimer: ReturnType<typeof setTimeout> | null = null;

/** Tiles mounted during the first load appear as they are; later arrivals get one entrance. */
export function markWallIntro(): void {
  if (introDone || introTimer) return;
  introTimer = setTimeout(() => {
    introDone = true;
  }, 1_500);
}

interface WallTileProps {
  video: VideoRow;
  featured: boolean;
}

export function WallTile({ video, featured }: WallTileProps) {
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = innerRef.current;
    if (!el || !introDone) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { opacity: 0, transform: "scale(0.94)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { duration: 700, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, []);

  const creator = creatorLabel(video);
  const ready = video.status === "ready" && Boolean(video.video_path);

  return (
    <div
      ref={innerRef}
      className="relative size-full overflow-hidden rounded-2xl border border-border-subtle bg-card"
    >
      {ready ? (
        <WallVideo video={video} />
      ) : (
        <div className="flex size-full flex-col justify-end gap-3 p-[6%]">
          <p
            className={cn(
              "flex items-center gap-2.5 font-heading font-semibold tracking-[-0.02em] text-foreground",
              featured ? "text-[clamp(18px,1.6vw,30px)]" : "text-[clamp(13px,0.95vw,18px)]",
            )}
          >
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full bg-primary motion-safe:animate-pulse"
            />
            {creator} is generating…
          </p>
          <p
            className={cn(
              "text-muted-foreground",
              featured
                ? "line-clamp-6 text-[clamp(15px,1.15vw,22px)] leading-snug"
                : "line-clamp-4 text-[clamp(12px,0.8vw,15px)] leading-snug",
            )}
          >
            {video.prompt}
          </p>
        </div>
      )}

      {ready ? (
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent",
            featured ? "px-[6%] pt-24 pb-[5%]" : "px-[7%] pt-14 pb-[6%]",
          )}
        >
          <p
            className={cn(
              "font-heading font-semibold tracking-[-0.02em] text-white",
              featured ? "text-[clamp(16px,1.35vw,26px)]" : "text-[clamp(12px,0.85vw,16px)]",
            )}
          >
            {creator}
          </p>
          <p
            className={cn(
              "mt-1 text-white/80",
              featured
                ? "line-clamp-3 text-[clamp(14px,1.05vw,20px)] leading-snug"
                : "line-clamp-2 text-[clamp(11px,0.72vw,14px)] leading-snug",
            )}
          >
            {video.prompt}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function WallVideo({ video }: { video: VideoRow }) {
  const ref = useRef<HTMLVideoElement>(null);
  const src = mediaUrl(video.video_path) ?? undefined;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // React does not reflect `muted` as an attribute; set it before asking to play.
    el.muted = true;
    const attempt = el.play();
    if (attempt) attempt.catch(() => {});
  }, [src]);

  return (
    <video
      ref={ref}
      src={src}
      poster={mediaUrl(video.poster_path) ?? undefined}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-label={`Video by ${creatorLabel(video)}: ${video.prompt}`}
      className="absolute inset-0 size-full bg-surface-recessed object-cover"
    />
  );
}
