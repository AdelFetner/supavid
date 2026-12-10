"use client";

import { useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VideoActions } from "@/components/supavid/video-actions";
import { creatorLabel, relativeTime } from "@/lib/supavid/format";
import { mediaUrl } from "@/lib/supavid/media";
import { claimPlayback, releasePlayback } from "@/lib/supavid/playback";
import type { VideoRow } from "@/lib/supavid/types";

function DialogPlayer({ url, poster }: { url: string; poster: string | null }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    claimPlayback(element);
    // Opening the player is a click, so sound is normally allowed. If the browser still
    // refuses, start muted: the controls let the visitor turn the sound on.
    element.play().catch(() => {
      element.muted = true;
      element.play().catch(() => {});
    });
    return () => releasePlayback(element);
  }, [url]);

  return (
    <video
      ref={ref}
      key={url}
      src={url}
      poster={poster ?? undefined}
      controls
      loop
      playsInline
      preload="auto"
      className="absolute inset-0 size-full bg-black object-contain"
    />
  );
}

/** Full-size player with sound, the whole prompt, and the same Like / Remix as the tile. */
export function VideoDialog({
  video,
  open,
  styleName,
  liked,
  now,
  onOpenChange,
  onClosed,
  onLike,
  onRemix,
}: {
  video: VideoRow | null;
  open: boolean;
  styleName: string | null;
  liked: boolean;
  now: number;
  onOpenChange: (open: boolean) => void;
  onClosed: () => void;
  onLike: () => void;
  onRemix: () => void;
}) {
  const url = video ? mediaUrl(video.video_path) : null;

  return (
    <Dialog
      open={open && video !== null}
      onOpenChange={(next) => onOpenChange(next)}
      onOpenChangeComplete={(next) => {
        if (!next) onClosed();
      }}
    >
      <DialogContent size="lg">
        {video ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[280px_minmax(0,1fr)] sm:gap-6">
            <div className="relative mx-auto aspect-[9/16] h-[min(56dvh,520px)] overflow-hidden rounded-xl border border-white/[0.1] bg-black sm:mx-0 sm:h-auto sm:w-[280px]">
              {url ? (
                <DialogPlayer url={url} poster={mediaUrl(video.poster_path)} />
              ) : (
                <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-muted-foreground">
                  This video file is not available yet.
                </p>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-4 sm:pt-1 sm:pr-8">
              <DialogHeader>
                <DialogTitle>Video by {creatorLabel(video)}</DialogTitle>
                <DialogDescription>
                  {[styleName, relativeTime(video.created_at, now)].filter(Boolean).join(", ")}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-1.5">
                <h3 className="text-xs font-medium text-muted-foreground">Prompt</h3>
                <p className="text-sm leading-relaxed break-words text-foreground">{video.prompt}</p>
              </div>

              <VideoActions
                likes={video.likes}
                liked={liked}
                onLike={onLike}
                onRemix={onRemix}
                size="default"
                className="-ml-2 sm:mt-auto"
              />
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
