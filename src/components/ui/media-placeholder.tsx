"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Stands in for a poster or video that has not loaded (missing file, slow bucket, 404).
 * Fills its positioned parent, so the 9:16 frame keeps its size and the layout never shifts.
 * Render it first and the media after it: loaded media covers it, missing media reveals it.
 */
export function MediaPlaceholder({
  label,
  note,
  compact = false,
  className,
}: {
  /** Usually the style name. Leave it out when the tile already shows its name. */
  label?: string | null;
  note?: string;
  /** Icon only, for thumbnails too small to hold text. */
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(255,94,43,0.10),transparent_60%),linear-gradient(180deg,#12151c,#0a0c11)] px-3 text-center",
        className
      )}
    >
      <Clapperboard className={cn("text-white/30", compact ? "size-4" : "size-5")} />
      {!compact && label ? (
        <span className="line-clamp-3 font-heading text-[13px] leading-tight font-semibold text-white/80">
          {label}
        </span>
      ) : null}
      {!compact && note ? (
        <span className="text-[11px] leading-tight text-white/60">{note}</span>
      ) : null}
    </span>
  );
}

/**
 * An `<img>` that removes itself when the file fails to load, so the placeholder behind it
 * shows instead of a broken-image icon. Also catches failures that happen before hydration.
 */
export function SafeImg({
  src,
  alt = "",
  onFail,
  ...props
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> & {
  /** Called once when this `src` fails, including failures caught after hydration. */
  onFail?: () => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const onFailRef = useRef(onFail);
  const [failedSrc, setFailedSrc] = useState<unknown>(null);

  useEffect(() => {
    onFailRef.current = onFail;
  });

  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) {
      const handle = window.setTimeout(() => {
        setFailedSrc(src);
        onFailRef.current?.();
      }, 0);
      return () => window.clearTimeout(handle);
    }
  }, [src]);

  if (!src || failedSrc === src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      onError={() => {
        setFailedSrc(src);
        onFail?.();
      }}
      {...props}
    />
  );
}
