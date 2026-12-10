import type { VideoRow } from "@/lib/supavid/types";

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });

const STEPS: Array<[limit: number, seconds: number, unit: Intl.RelativeTimeFormatUnit]> = [
  [3_600, 60, "minute"],
  [86_400, 3_600, "hour"],
  [604_800, 86_400, "day"],
  [2_629_800, 604_800, "week"],
  [31_557_600, 2_629_800, "month"],
  [Infinity, 31_557_600, "year"],
];

/** "3 min. ago", "2 days ago". `now` is passed in so render stays pure; 0 means "not known yet". */
export function relativeTime(iso: string, now: number): string {
  if (!now) return "";
  const seconds = (new Date(iso).getTime() - now) / 1000;
  const distance = Math.abs(seconds);
  if (!Number.isFinite(distance)) return "";
  if (distance < 45) return "just now";
  for (const [limit, size, unit] of STEPS) {
    if (distance < limit) return relative.format(Math.round(seconds / size), unit);
  }
  return "";
}

/** The name shown next to a video when the creator left the field empty. */
export function creatorLabel(video: Pick<VideoRow, "creator_name" | "is_seed">): string {
  const name = video.creator_name?.trim();
  if (name) return name;
  return video.is_seed ? "Supavid team" : "Anonymous";
}

export function likeCountLabel(likes: number): string {
  return `${likes} ${likes === 1 ? "like" : "likes"}`;
}
