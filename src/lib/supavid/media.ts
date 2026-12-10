/** Public URL of an object in the `videos` Storage bucket. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/videos/${path.replace(/^\/+/, "")}`;
}

/** Seed media layout inside the bucket: seed/videos/<file>.mp4, seed/previews/<file>.jpg, seed/reels/<file>.webp */
export function seedPath(kind: "videos" | "previews" | "reels", file: string): string {
  return `seed/${kind}/${file}`;
}
