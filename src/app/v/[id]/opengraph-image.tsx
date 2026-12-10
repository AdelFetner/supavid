import { ImageResponse } from "next/og";
import { creatorLabel } from "@/lib/supavid/format";
import { OG_SIZE, OgCard } from "@/lib/supavid/og-card";
import { getStyleName, getVideo, isVideoId, promptExcerpt } from "@/lib/supavid/server";

export const alt = "A vertical video made on Supavid";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const video = isVideoId(id) ? await getVideo(id) : null;

  if (!video) {
    return new ImageResponse(
      <OgCard eyebrow="Supavid" headline="Type a prompt. Get a vertical video." footer="Make your own in a minute." />,
      size
    );
  }

  const style = await getStyleName(video.preset_slug);
  return new ImageResponse(
    (
      <OgCard
        eyebrow={style ? `${style} style` : "Vertical video"}
        headline={`“${promptExcerpt(video.prompt, 140)}”`}
        footer={`Made by ${creatorLabel(video)}`}
      />
    ),
    size
  );
}
