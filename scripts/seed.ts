/**
 * Seeds the Supavid project:
 *  1. uploads public/showcase/{videos,previews,reels} to the `videos` bucket under seed/<kind>/<file>
 *  2. upserts public.presets from TRENDING_PRESETS
 *  3. inserts one curated public.videos row per preset that has a video
 *
 * Run: . scripts/ops-env.sh && npx --yes tsx scripts/seed.ts [--rows-only]
 * Safe to re-run: existing objects are skipped, rows are upserted.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { TRENDING_PRESETS } from "../src/lib/data/presets";

const BUCKET = "videos";
const ROWS_ONLY = process.argv.includes("--rows-only");
const KINDS = ["videos", "previews", "reels"] as const;
const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".png": "image/png",
};

/** Visual direction sent to the video model ahead of the visitor's prompt. Never exposed to clients. */
const STYLE_PROMPTS: Record<string, string> = {
  "ugc-morning-coffee-hook":
    "Authentic handheld smartphone selfie video in a sunlit home kitchen in the morning, a creator talking straight to camera with an iced coffee, natural skin texture, soft window light, slight handheld sway.",
  "ugc-golden-hour-car":
    "Authentic smartphone selfie video from the driver's seat of a parked car at golden hour, a creator confessing to camera, warm low sun flaring through the windshield, natural handheld framing.",
  "ugc-product-hold-demo":
    "Cozy bedroom creator setup with warm practical lamps, a person holding an unbranded product toward the lens in a tight vertical frame, shallow depth of field, natural handheld motion.",
  "ugc-street-mic-hook":
    "High-energy street interview at dusk on a city sidewalk, a small clip-on microphone held up to the subject, glowing city bokeh behind, fast handheld documentary framing.",
  "split-portfolio-critique":
    "Vertical split-screen composition: the top half shows a clean website or portfolio layout, the bottom half shows a creator with a clip-on microphone reacting and talking to camera, crisp studio light.",
  "kinetic-mic-hook":
    "Moody close-up of a stylish speaker in dark sunglasses with a clip-on microphone, dramatic low-key lighting, punctuated by bright full-screen flashes and bold kinetic typography energy.",
  "overhead-lifestyle-essay":
    "High-angle overhead shot of a person lying on a sofa talking up to the camera, shot on warm 35mm film with soft grain, intimate daylight, muted natural palette.",
  "studio-lookbook-monologue":
    "Full-body presenter in a minimalist white photo studio, a large softbox light visible in frame, clean seamless backdrop, editorial fashion-film look, steady locked-off camera.",
  "royal-betrayal-65s":
    "1970s hand-inked cel animation, caricatured medieval king and scheming advisor in a vaulted stone throne room, a diagonal sunbeam cutting through dust, limited five-colour palette, thick variable ink lines, paper grain.",
  "wall-street-panic-35s":
    "1970s hand-inked cel animation, a frantic caricatured 1929 stockbroker amid flying ticker tape and banknotes, sunlit stone skyscrapers with blue-violet shadows, thick ink lines, limited palette, paper grain.",
  "cobalt-mutiny-dual":
    "1970s hand-inked cel animation, a walrus-moustached sea captain holding a brass lantern on a ship deck at night, deep cobalt waves and salmon moonlight, thick ink lines, limited palette, paper grain.",
  "hyperrealistic-kittens":
    "Raw handheld smartphone footage at 2 AM in a dim kitchen, hyperrealistic fluffy kittens caught in the act, harsh phone-flash lighting, natural motion blur, candid home-video feel.",
  "neon-rooftop-sakuga":
    "High-end anime sakuga action on a rain-soaked Tokyo rooftop at night, dynamic sword choreography, electric-blue impact bursts, neon signs reflected in puddles, dramatic smear frames.",
  "mars-dome-3d-story":
    "Stylized 3D animated family-film look, expressive characters inside a glowing Martian greenhouse dome, soft volumetric light, warm rim lighting against red desert outside.",
  "midnight-alley-noir":
    "Graphic-novel noir with halftone dot shading and bold ink shadows, a wet cobblestone alley lit by a single street lamp, high-contrast palette with one accent colour, tense slow camera push.",
  "split-history-colosseum":
    "Vertical split-screen composition: the top half shows an expressive narrator talking to camera, the bottom half shows torch-lit ancient Roman architecture and machinery in cinematic detail.",
  "surreal-floating-props":
    "Deadpan presenter standing in a clean studio while dozens of Polaroids, receipts and paper cards float weightlessly around them in slow orbit, soft even light, surreal calm.",
  "press-conference-meme":
    "Post-match press conference, a deadpan speaker seated in front of a sponsor-less backdrop with foam broadcast microphones crowded under their chin, harsh camera flashes popping.",
  "claymation-mini-story":
    "Stop-motion claymation with visible thumbprint textures, small handcrafted clay characters on a miniature office set, slightly stuttered animation, warm practical lighting.",
  "roblox-night-shift":
    "Glossy blocky toy-like 3D characters in a convenience store at 3 AM, flickering fluorescent tube lights, eerie empty aisles, unsettling horror-short mood.",
  "ps2-aura-dialogue":
    "2004 sixth-generation console cutscene look, low-polygon characters with soft blurry textures talking at sunset, warm bloom lighting, slight interlaced video softness, fixed cinematic camera.",
  "ps1-unemployed-story":
    "1990s fifth-generation console look, chunky low-polygon characters in a small bedroom or kitchen, pixelated nearest-neighbour textures, dithered shading, wobbly vertices, deadpan mood.",
  "obsidian-saas-launch":
    "Premium product-launch motion graphics on a dark obsidian background, layered frosted-glass interface cards and glowing metric curves animating in, precise easing, subtle reflections.",
  "deep-space-explainer":
    "Stylized flat-shaded 3D science explainer, luminous cutaway diagrams of objects in deep space, slow-motion force ripples, bold simple shapes with a rich saturated palette.",
  "tactical-route-map":
    "Dark topographic 3D map seen from above, glowing amber route arcs drawing across the terrain, animated location pins and labels, documentary data-visualisation style, slow camera drift.",
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set (run: . scripts/ops-env.sh)`);
  return value;
}

async function main() {
  const supabase = createClient(requireEnv("SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Media -----------------------------------------------------------------
  let uploaded = 0;
  let skipped = 0;
  let failed = 0;
  const present: Record<string, Set<string>> = {};

  for (const kind of KINDS) {
    const dir = path.resolve("public/showcase", kind);
    present[kind] = new Set();
    if (!existsSync(dir)) {
      console.log(`skip ${kind}: ${dir} not found`);
      continue;
    }
    const { data: existing, error: listError } = await supabase.storage
      .from(BUCKET)
      .list(`seed/${kind}`, { limit: 1000 });
    if (listError) throw new Error(`list seed/${kind}: ${listError.message}`);
    const already = new Set((existing ?? []).map((o) => o.name));

    for (const file of readdirSync(dir).sort()) {
      const mime = MIME[path.extname(file).toLowerCase()];
      if (!mime) continue;
      if (already.has(file)) {
        present[kind].add(file);
        skipped++;
        continue;
      }
      // --rows-only: write the table rows for whatever is already in the bucket, upload nothing.
      if (ROWS_ONLY) continue;
      // Dropped connections are retried; upsert makes a repeat harmless.
      const bytes = readFileSync(path.join(dir, file));
      let error: { message: string } | null = null;
      for (let attempt = 1; attempt <= 4; attempt++) {
        const result = await supabase.storage.from(BUCKET).upload(`seed/${kind}/${file}`, bytes, {
          contentType: mime,
          cacheControl: "31536000",
          upsert: true,
        });
        error = result.error;
        if (!error) break;
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
      if (error) {
        failed++;
        console.log(`FAILED seed/${kind}/${file}: ${error.message}`);
      } else {
        present[kind].add(file);
        uploaded++;
        console.log(`uploaded seed/${kind}/${file}`);
      }
    }
  }
  console.log(`media: uploaded=${uploaded} skipped=${skipped} failed=${failed}`);

  // 2. Presets ---------------------------------------------------------------
  const presetRows = TRENDING_PRESETS.map((preset, index) => {
    const videoFile = preset.previewVideoUrl?.split("/").pop() ?? null;
    const posterFile = preset.previewReelUrl.split("/").pop() ?? null;
    return {
      slug: preset.slug,
      name: preset.name,
      category: preset.category,
      summary: preset.summary,
      sample_prompt: preset.samplePrompt,
      style_prompt: STYLE_PROMPTS[preset.slug] ?? `${preset.name}. ${preset.summary}`,
      video_path: videoFile && present.videos.has(videoFile) ? `seed/videos/${videoFile}` : null,
      poster_path: posterFile && present.reels.has(posterFile) ? `seed/reels/${posterFile}` : null,
      sort: index,
    };
  });
  const missingStyles = presetRows.filter((row) => !STYLE_PROMPTS[row.slug]).map((row) => row.slug);
  if (missingStyles.length) console.log("presets without a written style prompt:", missingStyles.join(", "));

  const { error: presetError } = await supabase.from("presets").upsert(presetRows, { onConflict: "slug" });
  if (presetError) throw new Error(`presets upsert: ${presetError.message}`);
  console.log(`presets: upserted=${presetRows.length}`);

  // 3. Curated videos ---------------------------------------------------------
  const { data: existingSeeds, error: seedReadError } = await supabase
    .from("videos")
    .select("id,preset_slug")
    .eq("is_seed", true);
  if (seedReadError) throw new Error(`videos read: ${seedReadError.message}`);
  const seeded = new Map((existingSeeds ?? []).map((row) => [row.preset_slug as string, row.id as string]));

  let inserted = 0;
  let updated = 0;
  // A fixed moment before launch: curated videos keep the preset order when sorted newest-first
  // and always sit below what visitors make.
  const base = Date.parse("2026-12-10T12:00:00Z");
  for (const [index, row] of presetRows.entries()) {
    if (!row.video_path) continue;
    const values = {
      created_at: new Date(base - index * 60_000).toISOString(),
      creator_name: "Supavid",
      prompt: row.sample_prompt,
      preset_slug: row.slug,
      status: "ready",
      model: "curated",
      duration_sec: 0,
      video_path: row.video_path,
      poster_path: row.poster_path,
      is_seed: true,
    };
    const existingId = seeded.get(row.slug);
    if (existingId) {
      const { error } = await supabase.from("videos").update(values).eq("id", existingId);
      if (error) throw new Error(`videos update ${row.slug}: ${error.message}`);
      updated++;
    } else {
      const { error } = await supabase.from("videos").insert(values);
      if (error) throw new Error(`videos insert ${row.slug}: ${error.message}`);
      inserted++;
    }
  }
  console.log(`curated videos: inserted=${inserted} updated=${updated}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
