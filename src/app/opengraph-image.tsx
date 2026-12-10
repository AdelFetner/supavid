import { ImageResponse } from "next/og";
import { OG_SIZE, OgCard } from "@/lib/supavid/og-card";

export const alt = "Supavid: type a prompt, get a vertical video.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Prompt to vertical video"
        headline="Type a prompt. Get a vertical video."
        footer="Pick a style, write one line, share the result."
      />
    ),
    size
  );
}
