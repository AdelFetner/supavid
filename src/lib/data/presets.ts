import { mediaUrl, seedPath } from "@/lib/supavid/media";

/** The four shelves the styles are filed under. */
export type StyleGroup = "creator" | "cel" | "cinematic" | "retro";

/** A visual style: a name, a one-line description, an example prompt and an example video. */
export interface StylePreset {
  slug: string;
  name: string;
  group: StyleGroup;
  category: string;
  summary: string;
  samplePrompt: string;
  /** Poster image for the example video. */
  previewReelUrl: string;
  /** Full-quality example video. */
  previewVideoUrl: string;
}

export const STYLE_GROUP_LABELS: Record<StyleGroup, string> = {
  creator: "Creator to camera",
  cel: "Hand-inked cel",
  cinematic: "Cinematic",
  retro: "Retro and graphics",
};

/** Styles shown in the hero rail, in order. */
export const FEATURED_STYLE_SLUGS = [
  "ps2-aura-dialogue",
  "hyperrealistic-kittens",
  "ugc-product-hold-demo",
  "cobalt-mutiny-dual",
  "split-history-colosseum",
  "surreal-floating-props",
  "deep-space-explainer",
  "tactical-route-map",
] as const;

const seedUrl = (kind: "videos" | "reels", file: string): string =>
  mediaUrl(seedPath(kind, file)) ?? "";

function style(
  slug: string,
  name: string,
  group: StyleGroup,
  category: string,
  media: string,
  summary: string,
  samplePrompt: string
): StylePreset {
  return {
    slug,
    name,
    group,
    category,
    summary,
    samplePrompt,
    previewReelUrl: seedUrl("reels", `${media}.webp`),
    previewVideoUrl: seedUrl("videos", `${media}.mp4`),
  };
}

export const TRENDING_PRESETS: StylePreset[] = [
  style(
    "ugc-morning-coffee-hook",
    "Morning kitchen hook",
    "creator",
    "ugc",
    "ugc-coffee-hook",
    "A handheld, to-camera reaction in a sunlit kitchen, iced coffee in hand.",
    "A creator reacts to their phone over a morning iced coffee in a bright kitchen, then turns the screen toward the camera."
  ),
  style(
    "ugc-golden-hour-car",
    "Car confession",
    "creator",
    "ugc",
    "ugc-car-confession",
    "A parked-car monologue at golden hour, filmed from the dashboard.",
    "A relatable creator leans toward the dashboard camera at sunset and admits the one habit that fixed their mornings."
  ),
  style(
    "ugc-product-hold-demo",
    "Product hold",
    "creator",
    "ugc",
    "ugc-desk-demo",
    "A creator in a warm bedroom setup holding a product straight up to the lens.",
    "A creator holds a matte sage-green serum bottle up to the lens in warm bedroom light and smiles."
  ),
  style(
    "ugc-street-mic-hook",
    "Dusk street interview",
    "creator",
    "ugc",
    "ugc-street-interview",
    "A sidewalk interview at dusk with a tiny clip-on mic and city lights behind.",
    "An energetic host holds a tiny wireless mic on a downtown sidewalk at dusk and asks how much people spend on apps."
  ),
  style(
    "split-portfolio-critique",
    "Split-screen critique",
    "creator",
    "ugc",
    "split-portfolio-critique",
    "A split screen: a website scrolls on top while a creator with a mic reacts below.",
    "Split screen: the top half scrolls through a design portfolio while a designer with a clip-on mic explains below why three case studies beat thirty."
  ),
  style(
    "kinetic-mic-hook",
    "Flash-card mic hook",
    "creator",
    "ugc",
    "kinetic-mic-hook",
    "A moody mic monologue in sunglasses, cut with full-screen flashes of bold type.",
    "A founder in sunglasses with a clip-on mic talks about a $9,400 launch, interrupted by crimson and black typography flashes."
  ),
  style(
    "overhead-lifestyle-essay",
    "Overhead film essay",
    "creator",
    "ugc",
    "overhead-lifestyle-essay",
    "A high-angle sofa monologue with a 35mm film look, made for personal stories.",
    "Overhead 35mm shot of someone on a Parisian sofa reminding viewers that honest stories beat polished ones."
  ),
  style(
    "studio-lookbook-monologue",
    "Studio softbox editorial",
    "creator",
    "ugc",
    "studio-lookbook-monologue",
    "A full-body presenter in a minimal photo studio, lit by a visible softbox.",
    "A full-body streetwear creative director in a concrete photo studio with a visible softbox light, explaining why taste beats gear."
  ),
  style(
    "royal-betrayal-65s",
    "Royal vault betrayal",
    "cel",
    "history",
    "cel-royal-betrayal",
    "Caricatured medieval figures in flat cel ink, lit by a diagonal sunbeam in a stone vault.",
    "A medieval king accidentally burns the entire royal treasury trying to humiliate a rival duke."
  ),
  style(
    "wall-street-panic-35s",
    "1929 ticker panic",
    "cel",
    "finance",
    "cel-wall-street",
    "A frantic cartoon broker throwing ticker tape between sunlit stone skyscrapers.",
    "One fat-finger trade wiped out $400 million before the opening bell even finished ringing."
  ),
  style(
    "cobalt-mutiny-dual",
    "Midnight mutiny",
    "cel",
    "folklore",
    "cel-midnight-ship",
    "A moustached sea captain with a brass lantern against cobalt waves and salmon moonlight.",
    "Three sailors boarded an empty ghost ship at midnight and found hot soup still steaming on deck."
  ),
  style(
    "hyperrealistic-kittens",
    "2 AM pizza kittens",
    "cinematic",
    "folklore",
    "hyperrealistic-kittens",
    "Handheld phone footage at 2 AM of two fluffy, realistic kittens caught stealing pizza.",
    "2 AM handheld phone POV catching two tiny fluffy kittens stealing a melted pepperoni pizza slice when the kitchen light clicks on."
  ),
  style(
    "neon-rooftop-sakuga",
    "Neon rooftop anime",
    "cinematic",
    "anime",
    "anime-sakuga-duel",
    "Rain-soaked Tokyo rooftop sword action with electric-blue impact bursts.",
    "A lone rooftop courier outran three cybernetic hunters using one broken blade and a blackout timer."
  ),
  style(
    "mars-dome-3d-story",
    "Mars dome glitch",
    "cinematic",
    "what_if",
    "pixar-3d-mars",
    "A stylized 3D animated short set inside a glowing greenhouse on Mars.",
    "What if the first Mars colony lost half its oxygen supply because of one missing semicolon?"
  ),
  style(
    "midnight-alley-noir",
    "Midnight alley noir",
    "cinematic",
    "crime",
    "noir-heist-alley",
    "Halftone ink shadows, wet cobblestones and a single street lamp, made for crime stories.",
    "A street magician cut power to an entire downtown block at noon and vanished with three gold bars."
  ),
  style(
    "split-history-colosseum",
    "Split-screen history",
    "cinematic",
    "history",
    "split-history-colosseum",
    "A split screen: an expressive narrator on top, torch-lit ancient Rome below.",
    "Split screen: a narrator in front of the Colosseum at sunset explains the hidden wooden elevators that lifted gladiators into the arena, shown below."
  ),
  style(
    "surreal-floating-props",
    "Surreal floating props",
    "cinematic",
    "tech",
    "surreal-floating-props",
    "A deadpan studio presenter surrounded by floating Polaroids, receipts and flash cards.",
    "A deadpan presenter in green tinted sunglasses stands still while Polaroids and flash cards float around them."
  ),
  style(
    "press-conference-meme",
    "Press conference comedy",
    "cinematic",
    "folklore",
    "press-conference-meme",
    "A harsh-flash press backdrop with foam microphones pushed under a deadpan speaker's chin.",
    "A flash-lit press conference where an exhausted founder confesses he missed three deadlines and went viral anyway."
  ),
  style(
    "claymation-mini-story",
    "Stop-motion clay",
    "cinematic",
    "finance",
    "claymation-mini-story",
    "Thumbprint-textured clay characters on a miniature handmade set, made for dry workplace comedy.",
    "A stop-motion clay office worker stares at red crashing charts on a tiny clay laptop while sipping miniature coffee."
  ),
  style(
    "roblox-night-shift",
    "3 AM blocky night shift",
    "retro",
    "crime",
    "roblox-night-shift",
    "A glossy, blocky 3D convenience store at 3 AM under flickering fluorescent lights.",
    "A blocky 3D gas station clerk at 3 AM watches a smiling figure in a yellow raincoat glide through the glass door under flickering lights."
  ),
  style(
    "ps2-aura-dialogue",
    "2004 console cutscene",
    "retro",
    "folklore",
    "ps2-aura-dialogue",
    "A sunset cutscene in the look of a 2004 console game, with CRT grain and white serif subtitles.",
    "Two dads talk on a porch at sunset. One brags that his son just graduated from Harvard; the other says his is just collecting aura."
  ),
  style(
    "ps1-unemployed-story",
    "Low-poly bedroom diary",
    "retro",
    "folklore",
    "ps1-unemployed-story",
    "Chunky low-poly rooms in the look of a 1990s console game, dithered and deadpan.",
    "Day 47 of being unemployed: staring at a rejection email on a CRT screen, then opening an empty fridge with one glowing lime."
  ),
  style(
    "obsidian-saas-launch",
    "Glass UI product launch",
    "retro",
    "tech",
    "code-saas-launch",
    "Layered glass interface cards and glowing metric curves on a dark background.",
    "Glass interface cards slide in one by one over a dark background while a growth curve lights up behind them."
  ),
  style(
    "deep-space-explainer",
    "Space cutaway explainer",
    "retro",
    "what_if",
    "code-kurzgesagt-space",
    "Stylized cutaway diagrams and luminous science visuals in slow motion.",
    "A medieval longbow arrow hits curved plate steel armor in slow motion, shown with a cutaway view of the impact."
  ),
  style(
    "tactical-route-map",
    "Tactical route map",
    "retro",
    "history",
    "code-map-geopolitics",
    "A dark topographic 3D map with glowing amber shipping routes and animated pins.",
    "Explain why a single 21-mile maritime strait quietly dictates global oil and shipping prices."
  ),
];
