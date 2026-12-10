"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ShareState = "idle" | "copied" | "failed";

function shareUrl(videoId: string): string {
  return `${window.location.origin}/v/${videoId}`;
}

/** Touch devices get the system share sheet; everything else copies the link. */
function prefersShareSheet(url: string): boolean {
  if (typeof navigator.share !== "function") return false;
  if (typeof navigator.canShare === "function" && !navigator.canShare({ url })) return false;
  return window.matchMedia("(pointer: coarse)").matches;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Shares the /v/<id> page of a video, or copies its link with a short confirmation. */
export function ShareButton({
  videoId,
  prompt,
  size = "sm",
  className,
}: {
  videoId: string;
  prompt?: string;
  size?: "sm" | "default";
  className?: string;
}) {
  const [state, setState] = useState<ShareState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function flash(next: ShareState) {
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2200);
  }

  async function onShare() {
    const url = shareUrl(videoId);
    if (prefersShareSheet(url)) {
      try {
        await navigator.share({ title: "A video made on Supavid", text: prompt, url });
        return;
      } catch (error) {
        // Closing the share sheet is not an error worth reporting.
        if ((error as DOMException)?.name === "AbortError") return;
      }
    }
    flash((await copyText(url)) ? "copied" : "failed");
  }

  const label = state === "copied" ? "Link copied" : state === "failed" ? "Copy failed" : "Share";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={size}
        onClick={() => void onShare()}
        aria-label={state === "idle" ? "Share this video" : label}
        className={cn(
          "gap-1.5 px-2 max-sm:h-11 pointer-coarse:h-11",
          state === "copied" && "text-primary-soft hover:text-primary-soft",
          className
        )}
      >
        {state === "copied" ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
        {label}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {state === "copied" ? "Link to this video copied to the clipboard" : state === "failed" ? "The link could not be copied" : ""}
      </span>
    </>
  );
}
