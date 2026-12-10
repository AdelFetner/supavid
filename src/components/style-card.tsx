"use client";

import { memo } from "react";
import { ShowcaseMedia } from "@/components/showcase-media";
import type { StylePreset } from "@/lib/data/presets";
import { cn } from "@/lib/utils";

interface StyleCardProps {
  preset: StylePreset;
  priority?: boolean;
  sizes: string;
  onSelect: (preset: StylePreset) => void;
  className?: string;
}

/** A 9:16 tile that plays a style's example video and opens it when pressed. */
export const StyleCard = memo(function StyleCard({
  preset,
  priority = false,
  sizes,
  onSelect,
  className,
}: StyleCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(preset)}
      aria-label={`Watch the ${preset.name} style`}
      className={cn(
        "group relative aspect-[9/16] overflow-hidden rounded-xl border border-white/[0.1] bg-surface-recessed text-left shadow-[0_12px_30px_-14px_rgba(0,0,0,0.8)] transition-[border-color,box-shadow,transform] duration-200 ease-studio [contain:layout_paint_style] focus-ring-crisp hover:-translate-y-0.5 hover:border-primary/70 hover:shadow-[0_20px_48px_-12px_rgba(0,0,0,0.92),0_0_0_1px_rgba(255,94,43,0.3)] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        className
      )}
    >
      <ShowcaseMedia
        videoUrl={preset.previewVideoUrl}
        fallbackUrl={preset.previewReelUrl}
        alt={`${preset.name} example video`}
        sizes={sizes}
        priority={priority}
        preferLightPreview
        className="transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-white/[0.09] ring-inset"
      />

      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060709]/95 via-[#060709]/55 to-transparent px-3 pt-12 pb-3">
        <span className="block truncate font-heading text-[13px] leading-tight font-semibold tracking-[-0.01em] text-white">
          {preset.name}
        </span>
      </span>
    </button>
  );
});
