/**
 * Art direction for the demo business. Services have a calendar colour (a validated categorical
 * palette: every block also carries its name, so colour is never the only cue) and an optional
 * photo. Team members have an optional portrait. Drop a photo into /public/images/... and put its
 * path here; until then a typeset block stands in. Prompts: docs/05-ronybook-images.md
 */
export const HERO_IMAGE: string | null = null; // e.g. "/images/hero.jpg"

export const SERVICE_LOOK: Record<string, { swatch: string; image: string | null; tag?: string }> = {
  "Haircut & style": { swatch: "#257de0", image: null, tag: "Most booked" },
  "Color & gloss": { swatch: "#f47230", image: null, tag: "Signature" },
  "Beard trim": { swatch: "#00b894", image: null },
  "Signature facial": { swatch: "#6a4ce2", image: null, tag: "New" },
  "Free consultation": { swatch: "#ee7fac", image: null },
};

const FALLBACKS = ["#f2a600", "#008a17", "#ec4647"];

export function serviceLook(name: string, id: number) {
  return SERVICE_LOOK[name] ?? { swatch: FALLBACKS[id % FALLBACKS.length], image: null };
}

export const TEAM_LOOK: Record<string, { image: string | null; bio: string }> = {
  "Ava Chen": { image: null, bio: "Precision cuts and lived-in color. Twelve years behind the chair." },
  "Noah Park": { image: null, bio: "Sharp fades, classic shaves, and the steadiest hands in the studio." },
  "Mia Torres": { image: null, bio: "Skin first. Calm, thorough facials tailored to you." },
};

/** The demo team's colours. Older installs were seeded with brighter ones; db.ts moves them over. */
export const STAFF_COLORS: [name: string, old: string, now: string][] = [
  ["Ava Chen", "#4F7CFF", "#b4532a"],
  ["Noah Park", "#A855F7", "#33507e"],
  ["Mia Torres", "#FF7A59", "#7d6a2a"],
];
