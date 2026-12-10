import { CommunityGallery } from "@/components/community-gallery";
import { CreateStudio } from "@/components/create-studio";
import { HeroVideoStage } from "@/components/hero-video-stage";
import { PresetRowsGallery } from "@/components/preset-rows-gallery";
import { BuiltOnSupabase } from "@/components/supavid/built-on-supabase";
import { SiteHeader } from "@/components/site-header";
import { TRENDING_PRESETS } from "@/lib/data/presets";

const WRAP = "mx-auto max-w-[1680px] px-4 sm:px-6";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#create"
        className="sr-only z-50 rounded-lg bg-surface-floating px-4 py-3 text-sm font-medium text-foreground focus-ring-crisp focus:not-sr-only focus:fixed focus:top-16 focus:left-4"
      >
        Skip to the video maker
      </a>

      <SiteHeader />

      <main className="flex-1">
        <section className={`${WRAP} pt-8 pb-12 lg:pt-12 lg:pb-14`}>
          <HeroVideoStage presets={TRENDING_PRESETS} />
        </section>

        <section aria-label="Built on Supabase" className="border-t border-border-subtle py-8">
          <div className={WRAP}>
            <BuiltOnSupabase />
          </div>
        </section>

        <section
          id="create"
          aria-label="Make a video"
          className="scroll-mt-14 border-t border-border-subtle bg-surface-subtle py-12 lg:py-16"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <CreateStudio />
          </div>
        </section>

        <section
          id="gallery"
          aria-label="Community gallery"
          className="scroll-mt-14 border-t border-border-subtle py-12 lg:py-16"
        >
          <div className={WRAP}>
            <CommunityGallery />
          </div>
        </section>

        <section
          id="styles"
          aria-label="Styles"
          className="scroll-mt-14 border-t border-border-subtle bg-surface-subtle py-12 lg:py-16"
        >
          <div className={WRAP}>
            <PresetRowsGallery presets={TRENDING_PRESETS} />
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-[#07080b] py-8">
        <div
          className={`${WRAP} flex flex-col justify-between gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center`}
        >
          <span className="font-heading text-sm font-semibold text-foreground">
            Supavid
          </span>
          <span>Made for Supabase Builder Day Rosario.</span>
        </div>
      </footer>
    </div>
  );
}
