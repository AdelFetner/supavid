import type { MetadataRoute } from "next";
import { SITE_URL, listReadyVideoIds, videoUrl } from "@/lib/supavid/server";

// Home plus the newest ready videos. If the table cannot be read, the sitemap is just the home page.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const videos = await listReadyVideoIds(100);
  return [
    { url: `${SITE_URL}/`, changeFrequency: "hourly", priority: 1 },
    ...videos.map((video) => ({
      url: videoUrl(video.id),
      lastModified: video.created_at,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
