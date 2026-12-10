"use client";

import { useCallback, useMemo, useState } from "react";
import { PresetTheaterLightbox } from "@/components/preset-theater-lightbox";
import { StyleCard } from "@/components/style-card";
import {
  STYLE_GROUP_LABELS,
  type StyleGroup,
  type StylePreset,
} from "@/lib/data/presets";
import { cn } from "@/lib/utils";

interface PresetRowsGalleryProps {
  presets: StylePreset[];
}

type Filter = "all" | StyleGroup;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All styles" },
  { id: "creator", label: STYLE_GROUP_LABELS.creator },
  { id: "cel", label: STYLE_GROUP_LABELS.cel },
  { id: "cinematic", label: STYLE_GROUP_LABELS.cinematic },
  { id: "retro", label: STYLE_GROUP_LABELS.retro },
];

/** Every style as a wall of playing 9:16 tiles, filterable by group. */
export function PresetRowsGallery({ presets }: PresetRowsGalleryProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [previewPreset, setPreviewPreset] = useState<StylePreset | null>(null);

  const visiblePresets = useMemo(
    () =>
      filter === "all" ? presets : presets.filter((preset) => preset.group === filter),
    [filter, presets]
  );

  const handleSelectPreset = useCallback((preset: StylePreset) => {
    setPreviewPreset(preset);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setPreviewPreset(null);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="font-heading text-xl font-bold tracking-[-0.03em] text-foreground sm:text-2xl">
            Styles
          </h2>
          <p className="max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
            {presets.length} looks to start from. Open one to watch its example and
            use it for your own video.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter styles"
          className="surface-recessed inline-flex flex-wrap items-center gap-1 self-start rounded-xl p-1 lg:self-auto"
        >
          {FILTERS.map((item) => {
            const isSelected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFilter(item.id)}
                className={cn(
                  "h-11 rounded-lg border px-3 text-[13px] font-medium transition-[color,background-color,border-color,box-shadow] duration-150 focus-ring-crisp sm:h-8 sm:text-xs pointer-coarse:sm:h-11",
                  isSelected
                    ? "border-white/[0.13] bg-gradient-to-b from-[#262c3a] to-[#1b202b] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)]"
                    : "border-transparent text-muted-foreground hover:bg-white/[0.045] hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {visiblePresets.map((preset) => (
          <StyleCard
            key={preset.slug}
            preset={preset}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
            onSelect={handleSelectPreset}
            className="w-full"
          />
        ))}
      </div>

      <PresetTheaterLightbox
        presets={visiblePresets}
        activePreset={previewPreset}
        onSelectPreset={handleSelectPreset}
        onClose={handleCloseLightbox}
      />
    </div>
  );
}
