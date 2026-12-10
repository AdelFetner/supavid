"use client";

import { Heart, Shuffle } from "lucide-react";
import { ShareButton } from "@/components/supavid/share-button";
import { Button } from "@/components/ui/button";
import { likeCountLabel } from "@/lib/supavid/format";
import { cn } from "@/lib/utils";

/**
 * Like + Remix (+ Share), shared by the gallery tile, the player dialog and the /v/<id> page.
 * Share appears when `shareId` is passed; it links to that video's page.
 */
export function VideoActions({
  likes,
  liked,
  onLike,
  onRemix,
  shareId,
  sharePrompt,
  size = "sm",
  className,
}: {
  likes: number;
  liked: boolean;
  onLike: () => void;
  onRemix: () => void;
  shareId?: string;
  sharePrompt?: string;
  size?: "sm" | "default";
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="ghost"
        size={size}
        aria-pressed={liked}
        aria-label={`${liked ? "Unlike" : "Like"} this video, ${likeCountLabel(likes)}`}
        onClick={onLike}
        className={cn(
          "gap-1.5 px-2 max-sm:h-11 pointer-coarse:h-11",
          liked && "text-primary-soft hover:text-primary-soft"
        )}
      >
        <Heart
          aria-hidden="true"
          className={cn(
            "transition-transform duration-150 ease-studio motion-reduce:transition-none",
            liked && "scale-110 fill-current"
          )}
        />
        <span className="font-mono text-xs tabular-nums">{likes}</span>
      </Button>
      <Button type="button" variant="ghost" size={size} onClick={onRemix}
        className="gap-1.5 px-2 max-sm:h-11 pointer-coarse:h-11"
      >
        <Shuffle aria-hidden="true" />
        Remix
      </Button>
      {shareId ? <ShareButton videoId={shareId} prompt={sharePrompt} size={size} /> : null}
    </div>
  );
}
