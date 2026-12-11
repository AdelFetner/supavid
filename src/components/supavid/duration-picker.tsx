"use client";

import { useId } from "react";
import { DURATION_MAX, DURATION_MIN } from "@/lib/supavid/types";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  { sec: 4, hint: "quick" },
  { sec: 8, hint: "one shot" },
  { sec: 12, hint: "short" },
  { sec: 15, hint: "longest" },
];

function renderEstimate(sec: number): string {
  // 4, 6 and 8 s go to the fast model; other lengths take longer.
  return sec === 4 || sec === 6 || sec === 8 ? "about 40 s to render" : "about 1–2 min to render";
}

/** Free length from 4 to 15 s, with a few suggested stops. */
export function DurationPicker({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (sec: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2 sm:max-w-md">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          Length
        </label>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          <span className="font-mono font-semibold text-foreground tabular-nums">{value} s</span>
          {" · "}
          {renderEstimate(value)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={DURATION_MIN}
        max={DURATION_MAX}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={`${value} seconds`}
        className="h-11 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50 sm:h-6"
      />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested lengths">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.sec}
            type="button"
            disabled={disabled}
            aria-pressed={value === s.sec}
            onClick={() => onChange(s.sec)}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors focus-ring-crisp disabled:opacity-50 sm:h-8 pointer-coarse:h-11",
              value === s.sec
                ? "border-primary/60 bg-primary/10 text-foreground"
                : "border-border-subtle text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="font-mono font-semibold tabular-nums">{s.sec}s</span>
            <span>{s.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
