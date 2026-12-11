"use client";

import { Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import { useQueryState } from "nuqs";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  LoaderCircle,
  Shuffle,
  TriangleAlert,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { DurationPicker } from "@/components/supavid/duration-picker";
import { ShareButton } from "@/components/supavid/share-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MediaPlaceholder, SafeImg } from "@/components/ui/media-placeholder";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ensureSession, getSupabase } from "@/lib/supabase/client";
import {
  clearRemix,
  subscribeRemix,
  useCreatorName,
  useRemix,
} from "@/lib/supavid/composer-store";
import { explainFunctionError, readFunctionError } from "@/lib/supavid/function-error";
import { mediaUrl } from "@/lib/supavid/media";
import {
  PROMPT_MAX,
  PROMPT_MIN,
  type GenerateRequest,
  DURATION_DEFAULT,
  type GenerateResponse,
  type PresetRow,
  type Quota,
  type SyncRequest,
  type SyncResponse,
  type VideoRow,
} from "@/lib/supavid/types";
import { usePresets } from "@/lib/supavid/use-presets";
import { cn } from "@/lib/utils";

const SYNC_INTERVAL_MS = 8_000;

function formatElapsed(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function StylePicker({
  presets,
  selected,
  onSelect,
  disabled,
}: {
  presets: PresetRow[];
  selected: string | null;
  onSelect: (slug: string | null) => void;
  disabled: boolean;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const tile =
    "group/style relative flex w-[76px] shrink-0 snap-start flex-col gap-1.5 rounded-lg text-left focus-ring-crisp disabled:opacity-50 sm:w-[84px]";
  const frame =
    "relative aspect-[9/16] w-full overflow-hidden rounded-lg border bg-surface-recessed transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none";
  const frameOn = "border-primary shadow-[0_0_0_2px_var(--primary)]";
  const frameOff = "border-white/[0.1] group-hover/style:border-white/[0.28]";
  const caption = (active: boolean) =>
    cn(
      "truncate text-[11px] leading-tight",
      active ? "font-semibold text-foreground" : "text-muted-foreground"
    );
  const check = (
    <span className="absolute top-1.5 right-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
    </span>
  );

  const readEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const start = row.scrollLeft <= 2;
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
    setEdges((current) =>
      current.start === start && current.end === end ? current : { start, end }
    );
  }, []);

  // Keep the selected style in view when it changes from outside (a ?preset= link or a remix).
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const active = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (active) {
      const target = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
      row.scrollTo({ left: Math.max(0, target) });
    }
    readEdges();
  }, [selected, presets.length, readEdges]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => readEdges());
    observer.observe(row);
    return () => observer.disconnect();
  }, [readEdges]);

  function page(direction: 1 | -1) {
    const row = rowRef.current;
    if (!row) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  }

  const selectedName =
    selected === null ? "Just my prompt" : presets.find((preset) => preset.slug === selected)?.name;
  const arrow =
    "hidden size-8 items-center justify-center rounded-lg border border-white/[0.12] bg-white/[0.03] text-muted-foreground transition-colors hover:border-white/[0.24] hover:text-foreground focus-ring-crisp disabled:pointer-events-none disabled:opacity-35 sm:flex";

  return (
    <fieldset className="relative min-w-0" disabled={disabled}>
      <legend className="mb-2 flex h-8 max-w-[calc(100%-5rem)] items-center gap-2 text-sm font-medium text-foreground">
        Style
        {selectedName ? (
          <span className="truncate text-xs font-normal text-muted-foreground">
            · {selectedName}
          </span>
        ) : null}
      </legend>
      {/* Pinned to the legend row: a fieldset's content box starts below its legend (h-8 + mb-2). */}
      <div className="absolute -top-10 right-0 flex gap-1.5">
        <button
          type="button"
          className={arrow}
          onClick={() => page(-1)}
          disabled={edges.start}
          aria-label="Show earlier styles"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={arrow}
          onClick={() => page(1)}
          disabled={edges.end}
          aria-label="Show more styles"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div
        ref={rowRef}
        onScroll={readEdges}
        className={cn(
          "relative -mx-1 flex snap-x scroll-px-1 gap-2.5 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:thin]",
          // A soft edge says "more this way" without covering the tiles.
          edges.start
            ? !edges.end && "[mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)]"
            : edges.end
              ? "[mask-image:linear-gradient(to_right,transparent,#000_28px)]"
              : "[mask-image:linear-gradient(to_right,transparent,#000_28px,#000_calc(100%-40px),transparent)]"
        )}
      >
        <button
          type="button"
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
          className={tile}
        >
          <span
            className={cn(
              frame,
              "flex items-center justify-center",
              selected === null ? frameOn : frameOff
            )}
          >
            {selected === null ? check : null}
            <span className="px-1.5 text-center text-[11px] leading-tight text-muted-foreground">
              Just my prompt
            </span>
          </span>
          <span className={caption(selected === null)}>No style</span>
        </button>

        {presets.map((preset) => {
          const active = preset.slug === selected;
          const poster = mediaUrl(preset.poster_path);
          return (
            <button
              key={preset.slug}
              type="button"
              aria-pressed={active}
              title={preset.summary}
              onClick={() => onSelect(preset.slug)}
              className={tile}
            >
              <span className={cn(frame, active ? frameOn : frameOff)}>
                <MediaPlaceholder compact />
                <StyleThumb poster={poster} video={mediaUrl(preset.video_path)} />
                {/* Keep the selection border above the media. */}
                <span
                  aria-hidden="true"
                  className={cn("absolute inset-0 rounded-[inherit]", active && "ring-2 ring-primary ring-inset")}
                />
                {active ? check : null}
              </span>
              <span className={caption(active)}>{preset.name}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * A style thumbnail: the poster when there is one, otherwise the first frame of the light
 * preview clip (fetched only once the tile is near the viewport). Both missing: the
 * placeholder behind it stays visible.
 */
function StyleThumb({ poster, video }: { poster: string | null; video: string | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [near, setNear] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const usePoster = Boolean(poster) && !posterFailed;
  const clip = video ? video.replace("/seed/videos/", "/seed/previews/") : null;

  useEffect(() => {
    const element = ref.current;
    if (!element || usePoster || !clip) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 200px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [usePoster, clip]);

  return (
    <span ref={ref} className="absolute inset-0">
      {usePoster ? (
        <SafeImg
          src={poster ?? undefined}
          loading="lazy"
          decoding="async"
          onFail={() => setPosterFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : clip && near && !videoFailed ? (
        <video
          src={`${clip}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          aria-hidden="true"
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
    </span>
  );
}

/** The selected style's example, looping quietly while the visitor writes. */
function StylePreview({ preset }: { preset: PresetRow }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  // The light preview clip (about 2 MB) instead of the full master.
  const src = videoFailed
    ? null
    : (mediaUrl(preset.video_path)?.replace("/seed/videos/", "/seed/previews/") ?? null);
  const poster = mediaUrl(preset.poster_path);

  // Plays only while on screen, and never under reduced motion.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) element.play().catch(() => {});
      else element.pause();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [src]);

  return (
    <>
      {/* The stage caption already names the style, so the placeholder stays an icon. */}
      <MediaPlaceholder className="pb-24" />
      {src ? (
        <video
          ref={ref}
          key={src}
          src={src}
          poster={poster ?? undefined}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          tabIndex={-1}
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : poster ? (
        <SafeImg src={poster} className="absolute inset-0 size-full object-cover" />
      ) : null}
    </>
  );
}

function LiveStage({
  video,
  startedAt,
  now,
  selectedPreset,
  submitting,
}: {
  video: VideoRow | null;
  startedAt: number | null;
  now: number;
  selectedPreset: PresetRow | null;
  submitting: boolean;
}) {
  const waiting = submitting || video?.status === "generating";
  const url = !waiting && video?.status === "ready" ? mediaUrl(video.video_path) : null;
  const elapsed = startedAt ? (now - startedAt) / 1000 : 0;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="surface-bezel mx-auto w-full max-w-[300px]">
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[13px] bg-surface-recessed">
          {url ? (
            <video
              key={url}
              src={url}
              poster={mediaUrl(video?.poster_path) ?? undefined}
              className="absolute inset-0 size-full object-cover"
              controls
              autoPlay
              muted
              loop
              playsInline
            />
          ) : waiting ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-5 text-center">
              <LoaderCircle
                className="size-9 animate-spin text-primary motion-reduce:animate-none"
                aria-hidden="true"
              />
              <p className="font-mono text-2xl font-semibold text-foreground tabular-nums">
                {formatElapsed(elapsed)}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                The model is rendering your video. This usually takes one to three minutes, and it
                will also appear in the gallery below.
              </p>
            </div>
          ) : video?.status === "failed" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-5 text-center">
              <TriangleAlert className="size-7 text-destructive" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">This video didn&apos;t render</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {video.error || "The model stopped before finishing."} Change the prompt a little
                and generate again.
              </p>
            </div>
          ) : selectedPreset ? (
            <>
              <StylePreview key={selectedPreset.slug} preset={selectedPreset} />
              <span className="absolute top-3 left-3 rounded-md border border-white/[0.14] bg-[#090b10]/86 px-1.5 py-0.5 text-[11px] leading-4 text-foreground">
                Style example
              </span>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060709] via-[#060709]/70 to-transparent p-4 pt-16">
                <p className="font-heading text-sm font-semibold text-foreground">
                  {selectedPreset.name}
                </p>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">
                  Your video replaces this example when it is ready.
                </p>
              </div>
            </>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,94,43,0.10),transparent_60%)] px-6 text-center">
              <Clapperboard className="size-7 text-white/35" aria-hidden="true" />
              <p className="text-sm leading-snug text-foreground">Your video plays here.</p>
              <p className="text-xs leading-snug text-muted-foreground">
                No style picked, so the prompt alone sets the look.
              </p>
            </div>
          )}
        </div>
      </div>
      <p className="min-h-5 text-center text-xs text-muted-foreground" role="status" aria-live="polite">
        {submitting
          ? "Sending your prompt…"
          : video?.status === "generating"
            ? "Generating. You can keep browsing while it renders."
            : video?.status === "ready"
              ? "Ready. It is live in the gallery for everyone."
              : video?.status === "failed"
                ? "Generation failed."
                : ""}
      </p>
      {url && video ? <ReadyShare videoId={video.id} prompt={video.prompt} /> : null}
    </div>
  );
}

/** Once a video is ready: a share button and a QR code to its page, to pass around the room. */
function ReadyShare({ videoId, prompt }: { videoId: string; prompt: string }) {
  // Only rendered after a client-side generation finishes, so window is always defined here.
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <div className="mx-auto flex w-full max-w-[300px] items-center gap-4 rounded-xl border border-border-subtle bg-surface-subtle p-3">
      {origin ? (
        <div className="shrink-0 rounded-md bg-white p-1.5">
          <QRCodeSVG value={`${origin}/v/${videoId}`} size={84} marginSize={0} aria-label="QR code to this video" />
        </div>
      ) : null}
      <div className="flex min-w-0 flex-col items-start gap-2">
        <p className="text-xs leading-snug text-muted-foreground">
          Scan to watch it on your phone, or send the link.
        </p>
        <ShareButton videoId={videoId} prompt={prompt} size="default" className="border border-border-subtle" />
      </div>
    </div>
  );
}

function CreateStudioInner() {
  const presets = usePresets();
  const [presetParam, setPresetParam] = useQueryState("preset");
  const remix = useRemix();
  const [creatorName, setCreatorName] = useCreatorName();

  const [prompt, setPrompt] = useState("");
  const [durationSec, setDurationSec] = useState(DURATION_DEFAULT);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [video, setVideo] = useState<VideoRow | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const promptId = useId();
  const nameId = useId();
  const helpId = useId();
  const reasonId = useId();

  const selectedPreset = presets.find((preset) => preset.slug === presetParam) ?? null;
  const selectedSlug = selectedPreset?.slug ?? null;

  const refreshQuota = useCallback(async () => {
    const userId = await ensureSession();
    if (!userId) return;
    const { data, error } = await getSupabase().rpc("quota_status");
    if (error || !data) return;
    const row = (Array.isArray(data) ? data[0] : data) as Quota | undefined;
    if (row && typeof row.used === "number" && typeof row.limit === "number") {
      setQuota({ used: row.used, limit: row.limit });
    }
  }, []);

  // Start the silent session and read the visitor's quota once.
  useEffect(() => {
    let alive = true;
    ensureSession().then((userId) => {
      if (alive && userId) void refreshQuota();
    });
    return () => {
      alive = false;
    };
  }, [refreshQuota]);

  // A "Remix" press in the gallery fills the composer and hands it focus.
  useEffect(() => {
    return subscribeRemix((draft) => {
      if (!draft) return;
      setPrompt(draft.prompt.slice(0, PROMPT_MAX));
      void setPresetParam(draft.presetSlug ?? null);
      setFailure(null);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      rootRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      window.setTimeout(() => promptRef.current?.focus({ preventScroll: true }), reduce ? 0 : 350);
    });
  }, [setPresetParam]);

  const videoId = video?.id ?? null;
  const generating = video?.status === "generating";

  // Live status of the visitor's own video.
  useEffect(() => {
    if (!videoId) return;
    const supabase = getSupabase();
    const channel = supabase
      .channel(`supavid-video-${videoId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "videos", filter: `id=eq.${videoId}` },
        (payload) => {
          const next = payload.new as VideoRow;
          setVideo((current) => (current && current.id === next.id ? { ...current, ...next } : current));
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [videoId]);

  // The elapsed clock runs for the whole wait: sending the prompt and rendering.
  const waiting = submitting || generating;
  useEffect(() => {
    if (!waiting) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(tick);
  }, [waiting]);

  // Fallback while generating: ask the server to check the provider every few seconds.
  useEffect(() => {
    if (!videoId || !generating) return;
    const supabase = getSupabase();
    const sync = window.setInterval(async () => {
      const body: SyncRequest = { id: videoId };
      const { data } = await supabase.functions.invoke<SyncResponse>("sync-video", { body });
      const next = data?.video;
      if (next) setVideo((current) => (current && current.id === next.id ? { ...current, ...next } : current));
    }, SYNC_INTERVAL_MS);
    return () => window.clearInterval(sync);
  }, [videoId, generating]);

  // A finished or failed video changes what the visitor has left.
  const settledStatus = video && video.status !== "generating" ? video.status : null;
  useEffect(() => {
    if (!settledStatus) return;
    const handle = window.setTimeout(() => void refreshQuota(), 0);
    return () => window.clearTimeout(handle);
  }, [settledStatus, refreshQuota]);

  const trimmed = prompt.trim();
  const tooShort = trimmed.length < PROMPT_MIN;
  const quotaSpent = quota !== null && quota.used >= quota.limit;
  const busy = waiting;

  let blockedReason: string | null = null;
  if (generating) blockedReason = "Wait for the current video to finish before starting another.";
  else if (quotaSpent) blockedReason = `You've used all ${quota?.limit} of your videos for this demo.`;
  else if (tooShort) {
    const missing = PROMPT_MIN - trimmed.length;
    blockedReason =
      trimmed.length === 0
        ? "Describe the video to generate it."
        : `Add ${missing} more character${missing === 1 ? "" : "s"} to the prompt.`;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || blockedReason) return;
    setSubmitting(true);
    setFailure(null);
    const startTime = Date.now();
    setStartedAt(startTime);
    setNow(startTime);
    try {
      const userId = await ensureSession();
      if (!userId) {
        setFailure(explainFunctionError({ error: "", code: "unauthorized" }));
        return;
      }
      const body: GenerateRequest = {
        prompt: trimmed,
        presetSlug: selectedSlug,
        remixOf: remix?.remixOf ?? null,
        creatorName: creatorName.trim() || null,
        durationSec,
      };
      const { data, error } = await getSupabase().functions.invoke<GenerateResponse>(
        "generate-video",
        { body }
      );
      if (error || !data?.video) {
        const parsed = await readFunctionError(error);
        if (parsed.quota) setQuota(parsed.quota);
        setFailure(explainFunctionError(parsed));
        return;
      }
      setVideo(data.video);
      if (data.quota) setQuota(data.quota);
      clearRemix();
    } catch {
      setFailure("The request didn't reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={rootRef} className="surface-card scroll-mt-20 rounded-2xl p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
        <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <h2 className="font-heading text-xl font-bold tracking-[-0.03em] text-foreground sm:text-2xl">
              Make a video
            </h2>
            <p className="max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
              Pick a style, describe one scene, and generate. The finished video plays here and
              lands in the gallery below.
            </p>
          </div>

          <StylePicker
            presets={presets}
            selected={selectedSlug}
            onSelect={(slug) => void setPresetParam(slug)}
            disabled={busy}
          />

          {remix ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#ff5e2b]/30 bg-[#ff5e2b]/10 px-3 py-2">
              <p className="flex min-w-0 items-center gap-2 text-sm text-primary-soft">
                <Shuffle className="size-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Remixing {remix.creatorName ? `${remix.creatorName}'s` : "a"} video. Change the
                  prompt to make it yours.
                </span>
              </p>
              <Button type="button" variant="ghost" size="xs" onClick={() => clearRemix()}>
                <X aria-hidden="true" />
                Stop remixing
              </Button>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={promptId} className="text-sm font-medium text-foreground">
                Prompt
              </label>
              {selectedPreset ? (
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="-my-3 h-11 px-1 sm:my-0 sm:h-auto sm:px-0 pointer-coarse:sm:-my-3 pointer-coarse:sm:h-11"
                  disabled={busy}
                  onClick={() => {
                    setPrompt(selectedPreset.sample_prompt.slice(0, PROMPT_MAX));
                    promptRef.current?.focus();
                  }}
                >
                  Use example
                </Button>
              ) : null}
            </div>
            <Textarea
              id={promptId}
              ref={promptRef}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value.slice(0, PROMPT_MAX))}
              maxLength={PROMPT_MAX}
              rows={4}
              disabled={busy}
              aria-describedby={helpId}
              placeholder={
                selectedPreset?.sample_prompt ??
                "A golden retriever in a tiny chef hat flipping pancakes in a sunlit kitchen"
              }
              className="min-h-28 resize-y"
            />
            <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
              <p id={helpId}>
                Say who or what is on screen, what happens, and where. One scene works best.
              </p>
              <span className="shrink-0 font-mono tabular-nums">
                {prompt.length}/{PROMPT_MAX}
              </span>
            </div>
          </div>

          <DurationPicker value={durationSec} onChange={setDurationSec} disabled={busy} />

          <div className="flex flex-col gap-2 sm:max-w-sm">
            <label htmlFor={nameId} className="text-sm font-medium text-foreground">
              Your name <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id={nameId}
              value={creatorName}
              onChange={(event) => setCreatorName(event.target.value)}
              maxLength={40}
              autoComplete="nickname"
              disabled={busy}
              className="h-11 sm:h-10"
              placeholder="Shown next to your video"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button
                type="submit"
                size="lg"
                className="h-12 w-full px-6 text-[15px] sm:h-11 sm:w-auto sm:min-w-48"
                disabled={busy || blockedReason !== null}
                aria-describedby={reasonId}
              >
                {busy ? (
                  <LoaderCircle
                    className="animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                    data-icon="inline-start"
                  />
                ) : null}
                {submitting ? "Sending…" : generating ? "Generating…" : "Generate video"}
              </Button>
              <p className="min-h-5 text-xs text-muted-foreground">
                {quota ? (
                  <>
                    <span className="font-mono tabular-nums text-foreground">
                      {quota.used} of {quota.limit}
                    </span>{" "}
                    videos used
                  </>
                ) : null}
              </p>
            </div>
            <div className="min-h-5 text-sm">
              <p role="alert" className="text-red-300">
                {failure}
              </p>
              {!failure && blockedReason ? (
                <p id={reasonId} className="text-muted-foreground">
                  {blockedReason}
                </p>
              ) : null}
            </div>
          </div>
        </form>

        <LiveStage
          video={video}
          startedAt={startedAt}
          now={now}
          selectedPreset={selectedPreset}
          submitting={submitting}
        />
      </div>
    </div>
  );
}

/** The composer: style + prompt in, a live 9:16 stage that turns into the finished video. */
export function CreateStudio() {
  return (
    <Suspense fallback={<Skeleton className="h-[620px] w-full rounded-2xl lg:h-[560px]" />}>
      <CreateStudioInner />
    </Suspense>
  );
}

export default CreateStudio;
