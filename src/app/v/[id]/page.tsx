import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { mediaUrl } from "@/lib/supavid/media";
import Link from "next/link";
import {
  getStyleName,
  getVideo,
  isVideoId,
  promptExcerpt,
  videoUrl,
} from "@/lib/supavid/server";
import { VideoView } from "./video-view";

/*
 * Cache Components: this route has no static params, so everything that reads `params` or the
 * database lives inside <Suspense>. The header and page frame prerender as the static shell and
 * the video streams in per request. Video data is not cached: status and likes change live.
 */

export async function generateMetadata({ params }: PageProps<"/v/[id]">): Promise<Metadata> {
  const { id } = await params;
  const video = isVideoId(id) ? await getVideo(id) : null;
  if (!video) {
    return { title: { absolute: "Video not found — Supavid" }, robots: { index: false } };
  }

  const excerpt = promptExcerpt(video.prompt);
  const by = video.creator_name?.trim() || (video.is_seed ? "the Supavid team" : "a Supavid visitor");
  const title = `${excerpt} — Supavid`;
  const description = `A vertical video made on Supavid by ${by}. Watch it, remix the prompt, or make your own.`;
  const canonical = videoUrl(video.id);
  const file = video.status === "ready" ? mediaUrl(video.video_path) : null;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: video.status === "ready" ? undefined : { index: false },
    openGraph: {
      type: "video.other",
      siteName: "Supavid",
      url: canonical,
      title,
      description,
      ...(file
        ? { videos: [{ url: file, secureUrl: file, type: "video/mp4", width: 1080, height: 1920 }] }
        : {}),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

async function VideoSection({ params }: { params: PageProps<"/v/[id]">["params"] }) {
  const { id } = await params;
  if (!isVideoId(id)) notFound();
  const video = await getVideo(id);
  if (!video || video.status === "failed") notFound();
  const styleName = await getStyleName(video.preset_slug);
  return <VideoView initial={video} styleName={styleName} />;
}

function VideoSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-1 items-start gap-8 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:gap-12"
    >
      <div className="mx-auto aspect-[9/16] w-full max-w-[360px] animate-pulse rounded-2xl bg-white/[0.04] motion-reduce:animate-none" />
      <div className="flex flex-col gap-4 md:pt-2">
        <div className="h-8 w-2/3 animate-pulse rounded-lg bg-white/[0.05] motion-reduce:animate-none" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-white/[0.04] motion-reduce:animate-none" />
        <div className="h-20 w-full max-w-[64ch] animate-pulse rounded-lg bg-white/[0.04] motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export default function VideoPage({ params }: PageProps<"/v/[id]">) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6 lg:py-14">
          <Suspense fallback={<VideoSkeleton />}>
            <VideoSection params={params} />
          </Suspense>
        </div>
      </main>
      <footer className="border-t border-border-subtle bg-[#07080b] py-8">
        <div className="mx-auto flex max-w-[1100px] flex-col justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <Link href="/" className="font-heading text-sm font-semibold text-foreground">
            Supavid
          </Link>
          <span>Made for Supabase Builder Day Rosario.</span>
        </div>
      </footer>
    </div>
  );
}
