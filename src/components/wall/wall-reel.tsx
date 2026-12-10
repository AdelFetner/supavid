"use client";

import { useEffect, useRef, useState } from "react";
import type { VideoRow } from "@/lib/supavid/types";
import { markWallIntro, WallTile } from "./wall-tile";

/** Hard cap on players mounted at once, for venue bandwidth. */
const MAX_TILES = 6;

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Layout: the newest video stands full height on the left; the next ones fill two rows to its
 * right. Each slot is absolutely positioned, so when a new video arrives every tile keeps its DOM
 * node (and keeps playing) while it glides one slot over.
 */
function computeSlots(width: number, height: number): Slot[] {
  if (width <= 0 || height <= 0) return [];
  const gap = Math.max(12, Math.round(height * 0.024));
  const featuredH = Math.min(height, (width * 16) / 9);
  const featuredW = (featuredH * 9) / 16;
  const slots: Slot[] = [{ x: 0, y: 0, w: featuredW, h: featuredH }];

  const smallH = (featuredH - gap) / 2;
  const smallW = (smallH * 9) / 16;
  const room = width - featuredW - gap;
  const columns = Math.max(0, Math.floor((room + gap) / (smallW + gap)));

  for (let col = 0; col < columns; col += 1) {
    for (let row = 0; row < 2; row += 1) {
      if (slots.length >= MAX_TILES) return slots;
      slots.push({
        x: featuredW + gap + col * (smallW + gap),
        y: row * (smallH + gap),
        w: smallW,
        h: smallH,
      });
    }
  }
  return slots;
}

export function WallReel({ videos }: { videos: VideoRow[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height },
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const slots = computeSlots(size.width, size.height);
  const visible = videos.slice(0, slots.length);

  useEffect(() => {
    if (visible.length > 0) markWallIntro();
  }, [visible.length]);

  return (
    <div ref={boxRef} className="relative size-full">
      {visible.map((video, index) => {
        const slot = slots[index];
        return (
          <div
            key={video.id}
            className="absolute top-0 left-0 transition-[transform,width,height] duration-700 ease-studio motion-reduce:transition-none"
            style={{
              width: slot.w,
              height: slot.h,
              transform: `translate3d(${slot.x}px, ${slot.y}px, 0)`,
            }}
          >
            <WallTile video={video} featured={index === 0} />
          </div>
        );
      })}
    </div>
  );
}
