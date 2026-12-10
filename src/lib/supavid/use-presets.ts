"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { TRENDING_PRESETS } from "@/lib/data/presets";
import { seedPath } from "@/lib/supavid/media";
import type { PresetRow } from "@/lib/supavid/types";

const PRESET_COLUMNS = "slug,name,category,summary,sample_prompt,video_path,poster_path,sort";

const fileOf = (url: string | undefined): string | null => {
  if (!url) return null;
  const name = url.split("/").pop();
  return name ? name : null;
};

/** The styles that ship with the app, used until (or if) the `presets` table cannot be read. */
export const FALLBACK_PRESETS: PresetRow[] = TRENDING_PRESETS.map((preset, index) => {
  const video = fileOf(preset.previewVideoUrl);
  const reel = fileOf(preset.previewReelUrl);
  return {
    slug: preset.slug,
    name: preset.name,
    category: preset.category,
    summary: preset.summary,
    sample_prompt: preset.samplePrompt,
    video_path: video ? seedPath("videos", video) : null,
    poster_path: reel ? seedPath("reels", reel) : null,
    sort: index,
  };
});

let cache: Promise<PresetRow[]> | null = null;

function loadPresets(): Promise<PresetRow[]> {
  if (!cache) {
    cache = (async () => {
      try {
        const { data, error } = await getSupabase()
          .from("presets")
          .select(PRESET_COLUMNS)
          .order("sort", { ascending: true });
        if (error || !data || data.length === 0) return FALLBACK_PRESETS;
        return data as PresetRow[];
      } catch {
        return FALLBACK_PRESETS;
      }
    })();
  }
  return cache;
}

export function usePresets(): PresetRow[] {
  const [presets, setPresets] = useState<PresetRow[]>(FALLBACK_PRESETS);
  useEffect(() => {
    let alive = true;
    loadPresets().then((rows) => {
      if (alive) setPresets(rows);
    });
    return () => {
      alive = false;
    };
  }, []);
  return presets;
}
