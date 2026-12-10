"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { STYLE_GROUP_LABELS, type StylePreset } from "@/lib/data/presets";
import { acquireModalVideoPause } from "@/lib/video-playback-manager";

interface PresetTheaterLightboxProps {
  presets: StylePreset[];
  activePreset: StylePreset | null;
  onSelectPreset: (preset: StylePreset) => void;
  onClose: () => void;
}

/** Plays one style's example video next to its description and example prompt. */
export function PresetTheaterLightbox({
  presets,
  activePreset,
  onSelectPreset,
  onClose,
}: PresetTheaterLightboxProps) {
  const open = activePreset !== null;

  // Keep the last style on screen while the dialog animates out.
  const [shown, setShown] = useState<StylePreset | null>(activePreset);
  if (activePreset && activePreset !== shown) {
    setShown(activePreset);
  }

  // Leaving through "Use this style" scrolls to the composer, so focus must not jump back.
  const leavingToCreate = useRef(false);

  // Pause the playing tiles behind the dialog while it is open.
  useEffect(() => {
    if (!open) return;
    return acquireModalVideoPause();
  }, [open]);

  const index = shown ? presets.findIndex((preset) => preset.slug === shown.slug) : -1;
  const canStep = presets.length > 1 && index !== -1;

  const step = useCallback(
    (dir: -1 | 1) => {
      if (!canStep) return;
      const next = presets[(index + dir + presets.length) % presets.length];
      if (next) onSelectPreset(next);
    },
    [canStep, index, presets, onSelectPreset]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (target.tagName === "VIDEO") return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    },
    [step]
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {shown ? (
        <DialogContent
          onKeyDown={handleKeyDown}
          finalFocus={() => {
            if (leavingToCreate.current) {
              leavingToCreate.current = false;
              return false;
            }
            return true;
          }}
          className="grid max-w-[820px] grid-cols-1 gap-0 overflow-hidden p-0 sm:grid-cols-[auto_minmax(0,1fr)] sm:overflow-hidden sm:p-0"
        >
          <div className="flex justify-center bg-black">
            <video
              key={shown.slug}
              src={shown.previewVideoUrl}
              poster={shown.previewReelUrl}
              autoPlay
              loop
              muted
              playsInline
              controls
              aria-label={`${shown.name} example video`}
              className="aspect-[9/16] h-[46dvh] max-h-[640px] bg-black object-cover sm:h-[min(80dvh,640px)]"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6 sm:pt-12">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-primary-soft">
                {STYLE_GROUP_LABELS[shown.group]}
              </p>
              <DialogTitle className="text-xl font-bold tracking-[-0.03em] sm:text-2xl">
                {shown.name}
              </DialogTitle>
              <DialogDescription className="leading-relaxed">
                {shown.summary}
              </DialogDescription>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium text-foreground">Example prompt</h3>
              <p className="surface-recessed rounded-xl p-3.5 text-sm leading-relaxed text-[#d4d9e4]">
                {shown.samplePrompt}
              </p>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button
                size="lg"
                className="h-11 px-5"
                nativeButton={false}
                render={
                  <Link
                    href={`/?preset=${encodeURIComponent(shown.slug)}#create`}
                    onClick={() => {
                      leavingToCreate.current = true;
                      onClose();
                    }}
                  />
                }
              >
                Use this style
              </Button>

              {canStep ? (
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {index + 1} of {presets.length}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    className="size-11"
                    aria-label="Previous style"
                    onClick={() => step(-1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    className="size-11"
                    aria-label="Next style"
                    onClick={() => step(1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        </DialogContent>
      ) : null}
    </Dialog>
  );
}
