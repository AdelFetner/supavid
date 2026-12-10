"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { MediaPlaceholder } from "@/components/ui/media-placeholder";
import { cn } from "@/lib/utils";
import {
  observeVideoLoad,
  registerManagedVideo,
  syncManagedVideo,
} from "@/lib/video-playback-manager";

interface ShowcaseMediaProps {
  videoUrl?: string;
  fallbackUrl: string;
  alt: string;
  sizes?: string;
  priority?: boolean;
  showAudioToggle?: boolean;
  /** Keep playback active even when a modal pauses background grid videos. */
  alwaysPlay?: boolean;
  /** Use the lightweight muted preview MP4 for small grid/rail cards. */
  preferLightPreview?: boolean;
  /** Shown on the placeholder while the media is missing. Leave out when the card names itself. */
  placeholderLabel?: string;
  className?: string;
}

function toLightPreviewUrl(videoUrl: string): string {
  if (videoUrl.includes("/seed/videos/")) {
    return videoUrl.replace("/seed/videos/", "/seed/previews/");
  }
  return videoUrl;
}

export const ShowcaseMedia = memo(function ShowcaseMedia({
  videoUrl,
  fallbackUrl,
  alt,
  sizes = "360px",
  priority = false,
  showAudioToggle = false,
  alwaysPlay = false,
  preferLightPreview = false,
  placeholderLabel,
  className,
}: ShowcaseMediaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [shouldLoad, setShouldLoad] = useState(priority || alwaysPlay);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  const resolvedVideoUrl =
    videoUrl && preferLightPreview && !showAudioToggle
      ? toLightPreviewUrl(videoUrl)
      : videoUrl;

  // Defer attaching the MP4 source until the card is near the viewport.
  useEffect(() => {
    if (!resolvedVideoUrl || shouldLoad) return;
    const container = containerRef.current;
    if (!container) return;
    return observeVideoLoad(container, () => {
      setShouldLoad(true);
    });
  }, [resolvedVideoUrl, shouldLoad]);

  // Register with the shared viewport/visibility/modal playback coordinator.
  useEffect(() => {
    if (!resolvedVideoUrl || !shouldLoad) return;
    const container = containerRef.current;
    const video = videoRef.current;
    if (!container || !video) return;
    // Reduced motion: the poster stays up and nothing plays on its own.
    if (!alwaysPlay && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Ensure DOM muted property is locked before autoplay attempt (React SSR quirk).
    video.muted = muted;

    const unregister = registerManagedVideo(container, video, alwaysPlay);

    const handleReady = () => {
      syncManagedVideo(container);
    };
    video.addEventListener("loadeddata", handleReady);
    video.addEventListener("canplay", handleReady);

    return () => {
      video.removeEventListener("loadeddata", handleReady);
      video.removeEventListener("canplay", handleReady);
      unregister();
    };
  }, [resolvedVideoUrl, shouldLoad, alwaysPlay]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleMute = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setMuted((prev) => {
        const next = !prev;
        if (videoRef.current) {
          videoRef.current.muted = next;
          if (!next && videoRef.current.paused) {
            videoRef.current.play().catch(() => {});
          }
        }
        return next;
      });
    },
    []
  );

  if (resolvedVideoUrl) {
    return (
      <div ref={containerRef} className="relative h-full w-full">
        {/* Painted under the video: visible only while neither poster nor frames have loaded. */}
        <MediaPlaceholder label={placeholderLabel} />
        <video
          ref={videoRef}
          key={resolvedVideoUrl}
          src={shouldLoad ? resolvedVideoUrl : undefined}
          poster={fallbackUrl || undefined}
          loop
          muted={muted}
          playsInline
          preload={shouldLoad ? (priority || alwaysPlay ? "auto" : "metadata") : "none"}
          aria-label={alt}
          className={cn("relative h-full w-full object-cover", className)}
        />
        {showAudioToggle && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Unmute video audio" : "Mute video audio"}
            className="absolute top-3 right-3 z-10 flex size-8 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            {muted ? (
              <VolumeX className="size-4" aria-hidden="true" />
            ) : (
              <Volume2 className="size-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <MediaPlaceholder label={placeholderLabel} />
      {failedImage === fallbackUrl ? null : (
        <Image
          src={fallbackUrl}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          sizes={sizes}
          onError={() => setFailedImage(fallbackUrl)}
          className={cn("object-cover", className)}
        />
      )}
    </>
  );
});
