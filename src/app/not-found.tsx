import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex flex-1 items-center">
        <div className="mx-auto flex w-full max-w-[560px] flex-col items-start gap-5 px-4 py-20 sm:px-6">
          <p className="font-mono text-xs tabular-nums text-primary-soft">404</p>
          <h1 className="font-heading text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
            This video is not here
          </h1>
          <p className="max-w-[52ch] text-base leading-relaxed text-muted-foreground">
            The link may be mistyped, or the video failed to generate and was never published. The gallery has
            everything that made it, and a new one takes about a minute.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button size="lg" className="h-11 rounded-xl px-5" nativeButton={false} render={<Link href="/#create" />}>
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              Make a video
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="h-11 rounded-xl px-5"
              nativeButton={false}
              render={<Link href="/#gallery" />}
            >
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              Browse the gallery
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
