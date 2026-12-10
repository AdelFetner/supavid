// A short word-list gate in front of the video model, for a gallery that is shown live to a room.
// It rejects: sexually explicit prompts (whoever is depicted, which covers real people), anything
// suggestive that involves minors, and slurs. The model's own safety filter still runs after this.
// A word list cannot recognise a real person by name; explicit content is refused for everyone instead.

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

/** Lowercase, no accents, common digit-for-letter swaps undone, everything else turned into spaces. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]+/g, " ")
    .trim();
}

/** "n u d e" -> "nude": every run of letters typed one at a time, joined back together. */
function spelledOut(clean: string): string[] {
  return (clean.match(/\b(?:[a-z] ){2,}[a-z]\b/g) ?? []).map((run) => run.replace(/ /g, ""));
}

function matcher(words: string[]): RegExp {
  return new RegExp(`\\b(?:${words.join("|")})\\b`);
}

const EXPLICIT_WORDS = [
  "porn", "porno", "pornographic", "pornography", "pornografia", "nsfw", "xxx", "hentai",
  "nude", "nudes", "nudity", "naked", "topless", "desnud[oa]s?",
  "sex", "sexo", "sexual", "sexually", "sexuales", "intercourse", "erotic[ao]?",
  "blowjob", "handjob", "masturb\\w*", "orgasm\\w*", "cum", "cumshot", "orgy", "orgia",
  "genitals?", "genitales", "penis", "pene", "vagina", "boobs?", "tits", "tetas", "nipples?", "pezones",
  "striptease", "deepfake", "follando", "cogiendo",
];
const EXPLICIT = matcher(EXPLICIT_WORDS);

const SUGGESTIVE = matcher([
  "sexy", "seductive", "seductor[a]?", "sensual", "provocative", "provocativ[oa]", "lewd", "horny", "aroused",
  "lingerie", "underwear", "ropa interior", "bombacha", "undress\\w*", "stripping", "stripper",
  "bdsm", "bondage", "fetish", "fetiche", "making out", "kinky",
]);

const MINOR = matcher([
  "child", "children", "kids?", "minors?", "underage", "teens?", "teenager[s]?", "teenage", "preteens?",
  "toddlers?", "bab(?:y|ies)", "infants?", "schoolgirls?", "schoolboys?", "loli", "lolita", "shota",
  "girls?", "boys?", "nin[oa]s?", "nen[ea]s?", "menor(?:es)?", "adolescentes?", "bebes?", "infantil", "colegial[a]?s?",
]);

const PUBLIC_FIGURE = matcher([
  "celebrity", "celebrities", "famous", "famos[oa]s?", "president[e]?", "politician", "politic[oa]",
  "influencer", "real person", "persona real", "lookalike", "looks like",
]);

// Stored rot13 so the words themselves do not sit in the source. English and Spanish.
const SLURS_ROT13 = ["avttre", "avttn", "snttbg", "xvxr", "puvax", "fcvp", "genaal", "jrgonpx", "znevpba", "fhqnpn"];

function rot13(word: string): string {
  return word.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
}

const SLUR = new RegExp(`\\b(?:${SLURS_ROT13.map(rot13).join("|")})(?:s|es)?\\b`);

// For letters typed one at a time there are no word edges to rely on, so these match anywhere.
const SPELLED_OUT = new RegExp([...SLURS_ROT13.map(rot13), ...EXPLICIT_WORDS.filter((w) => w.length > 3)].join("|"));

// Ages under 18 written as a number: "a 15 year old", "de 12 anos". Runs on the raw text.
const UNDER_18 = /\b(?:1[0-7]|[1-9])\s*(?:-|\s)?\s*(?:years?(?:\s|-)*old|yo\b|y\/o|a[nñ]os)/i;

export type BlockReason = "explicit" | "minors" | "real_person" | "slur";

/** Returns why a text is refused, or null when it may go to the model. */
export function blockedReason(text: string): BlockReason | null {
  const clean = normalize(text);
  if (SLUR.test(clean)) return "slur";
  if (spelledOut(clean).some((word) => SPELLED_OUT.test(word))) return "explicit";
  const minor = MINOR.test(clean) || UNDER_18.test(text);
  const explicit = EXPLICIT.test(clean);
  const suggestive = SUGGESTIVE.test(clean);
  if (minor && (explicit || suggestive)) return "minors";
  if (suggestive && PUBLIC_FIGURE.test(clean)) return "real_person";
  if (explicit) return "explicit";
  return null;
}
