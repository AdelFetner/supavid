"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PresetTheaterLightbox } from "@/components/preset-theater-lightbox";
import { StyleCard } from "@/components/style-card";
import { LiveCounter } from "@/components/supavid/live-counter";
import { Button } from "@/components/ui/button";
import { FEATURED_STYLE_SLUGS, type StylePreset } from "@/lib/data/presets";

interface HeroVideoStageProps {
  presets: StylePreset[];
}

/** The opening statement beside a rail of playing example videos. */
export function HeroVideoStage({ presets }: HeroVideoStageProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const [selectedPreset, setSelectedPreset] = useState<StylePreset | null>(null);

  const featured = useMemo(() => {
    const bySlug = new Map(presets.map((preset) => [preset.slug, preset]));
    return FEATURED_STYLE_SLUGS.map((slug) => bySlug.get(slug)).filter(
      (preset): preset is StylePreset => Boolean(preset)
    );
  }, [presets]);

  const handleSelectPreset = useCallback((preset: StylePreset) => {
    setSelectedPreset(preset);
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setSelectedPreset(null);
  }, []);

  const scrollRail = useCallback((dir: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollBy({
      left: dir * Math.round(rail.clientWidth * 0.72),
      behavior: reduced ? "auto" : "smooth",
    });
  }, []);

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-12">
      <div className="flex flex-col items-start gap-5">
        <LiveCounter />
        <h1 className="font-heading text-[40px] leading-[1.02] font-bold tracking-[-0.045em] text-balance text-foreground sm:text-5xl lg:text-[56px]">
          Type a prompt. Get a vertical video.
        </h1>
        <p className="max-w-[46ch] text-base leading-relaxed text-muted-foreground">
          Pick a visual style, describe one scene, and Supavid generates a short
          vertical video. No account needed. Finished videos join the community
          gallery.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            size="lg"
            className="h-11 px-6"
            nativeButton={false}
            render={<Link href="/#create" />}
          >
            Make a video
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-11 px-5"
            nativeButton={false}
            render={<Link href="/#gallery" />}
          >
            Watch the gallery
          </Button>
        </div>
      </div>

      <div className="relative min-w-0">
        <div
          ref={railRef}
          role="group"
          aria-label="Example videos by style"
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {featured.map((preset, index) => (
            <StyleCard
              key={preset.slug}
              preset={preset}
              priority={index < 4}
              sizes="(max-width: 640px) 46vw, 210px"
              onSelect={handleSelectPreset}
              className="w-[46vw] shrink-0 snap-start sm:w-[30vw] md:w-[23vw] lg:w-[190px] xl:w-[210px]"
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollRail(-1)}
          aria-label="Scroll example videos left"
          className="btn-tactile-keycap absolute top-1/2 left-2.5 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full text-foreground focus-ring-crisp lg:flex"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => scrollRail(1)}
          aria-label="Scroll example videos right"
          className="btn-tactile-keycap absolute top-1/2 right-2.5 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full text-foreground focus-ring-crisp lg:flex"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <PresetTheaterLightbox
        presets={featured}
        activePreset={selectedPreset}
        onSelectPreset={handleSelectPreset}
        onClose={handleCloseLightbox}
      />
    </div>
  );
}
