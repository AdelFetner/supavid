"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Clapperboard } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { VideoRow } from "@/lib/supavid/types";
import { cn } from "@/lib/utils";
import { useWallFeed } from "./use-wall-feed";
import { WallReel } from "./wall-reel";

const DEFAULT_TARGET = "https://supavid.vercel.app/#create";
const CURSOR_IDLE_MS = 3_000;
const PICKS_THRESHOLD = 6;

function subscribeToNothing(): () => void {
  return () => {};
}

/** `?url=` overrides where the QR code points; only http(s) URLs are accepted. */
function readWallOptions(search: string): { target: string; pickers: boolean } {
  const params = new URLSearchParams(search);
  const pickers = params.get("pickers") === "1";
  const raw = params.get("url");
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return { target: parsed.toString(), pickers };
      }
    } catch {
      // fall through to the default target
    }
  }
  return { target: DEFAULT_TARGET, pickers };
}

function displayHost(target: string): string {
  try {
    const url = new URL(target);
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return `${url.host}${path}`;
  } catch {
    return target;
  }
}

function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

export function WallScreen() {
  const search = useSyncExternalStore(
    subscribeToNothing,
    () => window.location.search,
    () => "",
  );
  const { target, pickers } = useMemo(() => readWallOptions(search), [search]);
  const feed = useWallFeed();
  const idle = useIdleCursor();

  const videos: VideoRow[] = useMemo(() => {
    const readyCommunity = feed.items.filter((v) => v.status === "ready").length;
    if (!pickers || readyCommunity >= PICKS_THRESHOLD) return feed.items;
    const room = Math.max(0, PICKS_THRESHOLD - feed.items.length);
    return [...feed.items, ...feed.seeds.slice(0, room)];
  }, [feed.items, feed.seeds, pickers]);

  const waiting = feed.loaded && videos.length === 0;

  return (
    <main
      className={cn(
        "fixed inset-0 flex overflow-hidden bg-background text-foreground select-none",
        idle && "cursor-none",
      )}
    >
      <section
        aria-label="How to join"
        className="flex h-full w-1/3 min-w-0 shrink-0 flex-col justify-between gap-[3vh] py-[6vh] pr-[3vw] pl-[4vw]"
      >
        <div className="flex flex-col gap-[3vh]">
          <div className="flex items-center gap-3">
            <span className="flex size-[clamp(30px,2.4vw,44px)] items-center justify-center rounded-[10px] border border-orange-300/30 bg-gradient-to-b from-[#f55926] via-[#de4111] to-[#c43308] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_6px_rgba(0,0,0,0.5)]">
              <Clapperboard className="size-[55%]" aria-hidden="true" />
            </span>
            <span className="font-heading text-[clamp(18px,1.5vw,28px)] font-bold tracking-[-0.03em]">
              Supavid
            </span>
          </div>
          <h1 className="font-display text-[clamp(34px,3.5vw,68px)] leading-[1.02] font-bold tracking-[-0.045em] text-balance">
            Type a prompt. Get a vertical video.
          </h1>
          <p className="max-w-[34ch] text-[clamp(15px,1.15vw,22px)] leading-snug text-muted-foreground">
            Make one from your phone. It plays here as soon as it is ready.
          </p>
        </div>

        <div className="flex flex-col gap-[2.2vh]">
          <div className="aspect-square w-[min(100%,36vh)] rounded-2xl bg-white p-[0.8vh] shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
            <QRCodeSVG
              value={target}
              size={512}
              level="M"
              marginSize={2}
              bgColor="#ffffff"
              fgColor="#090a0d"
              title={`QR code to ${displayHost(target)}`}
              className="block size-full"
            />
          </div>
          <p className="font-heading text-[clamp(22px,2.1vw,40px)] leading-none font-semibold tracking-[-0.03em] break-all">
            {displayHost(target)}
          </p>
        </div>

        <WallCounts counts={feed.counts} />
      </section>

      <section aria-label="Newest videos" className="relative h-full min-w-0 flex-1 py-[6vh] pr-[4vw]">
        {waiting ? (
          <WaitingState unavailable={!feed.available} />
        ) : (
          <WallReel videos={videos} />
        )}
      </section>
    </main>
  );
}

function WallCounts({ counts }: { counts: ReturnType<typeof useWallFeed>["counts"] }) {
  // Reserve the height even while unknown so nothing moves when the numbers arrive.
  return (
    <div className="min-h-[clamp(52px,6vh,72px)] text-[clamp(15px,1.2vw,22px)] leading-snug tabular-nums" aria-live="polite">
      {counts ? (
        <>
          <p className="text-foreground">{plural(counts.madeToday, "video made today", "videos made today")}</p>
          <p className="flex items-center gap-2.5 text-muted-foreground">
            {counts.generating > 0 ? (
              <span aria-hidden="true" className="size-2 rounded-full bg-primary motion-safe:animate-pulse" />
            ) : null}
            {plural(counts.generating, "generating right now", "generating right now")}
          </p>
        </>
      ) : null}
    </div>
  );
}

function WaitingState({ unavailable }: { unavailable: boolean }) {
  return (
    <div className="flex size-full items-center justify-center rounded-3xl border border-dashed border-border-strong">
      <div className="max-w-[30ch] text-center">
        <p className="font-heading text-[clamp(24px,2.2vw,42px)] leading-tight font-semibold tracking-[-0.03em]">
          Waiting for the first video
        </p>
        <p className="mt-3 text-[clamp(15px,1.15vw,22px)] leading-snug text-muted-foreground">
          {unavailable
            ? "The gallery will appear here as soon as it is reachable."
            : "Scan the code, write a prompt, and yours shows up here."}
        </p>
      </div>
    </div>
  );
}

/** Hides the pointer after a few seconds without movement, so it never sits on the projection. */
function useIdleCursor(): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), CURSOR_IDLE_MS);
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), CURSOR_IDLE_MS);
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
    };
  }, []);
  return idle;
}
