/**
 * Art direction for the demo business. Every service and team member has a generated artwork
 * (gradients in its own palette) and an optional photo slot. Drop a photo into /public/images/...
 * and put its path here: the artwork is replaced automatically. Prompts: docs/05-ronybook-images.md
 */
export type Palette = readonly [string, string, string];

export const HERO_IMAGE: string | null = null; // e.g. "/images/hero.jpg"

export const SERVICE_LOOK: Record<string, { palette: Palette; image: string | null; tag?: string }> = {
  "Haircut & style": { palette: ["#e8c48c", "#9a6b3f", "#2a1d14"], image: null, tag: "Most booked" },
  "Color & gloss": { palette: ["#f0a38a", "#b4507a", "#2b1220"], image: null, tag: "Signature" },
  "Beard trim": { palette: ["#d9a066", "#6b4a2f", "#1a1410"], image: null },
  "Signature facial": { palette: ["#f3d9c4", "#9bb7a2", "#1d2420"], image: null, tag: "New" },
  "Free consultation": { palette: ["#f4ede4", "#b9a993", "#26211c"], image: null },
};

const FALLBACKS: Palette[] = [
  ["#e8c48c", "#7c5a3a", "#1f1712"],
  ["#c9b6f2", "#6d5aa8", "#1b1630"],
  ["#9fd3c7", "#3f7c70", "#11201d"],
];

export function serviceLook(name: string, id: number) {
  return SERVICE_LOOK[name] ?? { palette: FALLBACKS[id % FALLBACKS.length], image: null };
}

export const TEAM_LOOK: Record<string, { image: string | null; bio: string }> = {
  "Ava Chen": { image: null, bio: "Precision cuts and lived-in color. Twelve years behind the chair." },
  "Noah Park": { image: null, bio: "Sharp fades, classic shaves, and the steadiest hands in the studio." },
  "Mia Torres": { image: null, bio: "Skin first. Calm, thorough facials tailored to you." },
};
