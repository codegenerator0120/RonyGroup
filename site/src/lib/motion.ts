/**
 * Motion harmony rules: every animation on the site uses these values.
 * One easing curve, three speeds, one stagger. Movement goes toward each other.
 */
export const EASE = [0.22, 1, 0.36, 1] as const;

export const DUR = {
  fast: 0.2, // hovers, small feedback
  base: 0.5, // section reveals
  slow: 0.9, // hero and story moments
} as const;

export const STAGGER = 0.1; // teammates arriving one after another

export const DIVISION_COLOR = {
  studio: "var(--color-studio)",
  ai: "var(--color-ai)",
  originals: "var(--color-originals)",
} as const;

export const DIVISION_HEX = {
  studio: "#4f7cff",
  ai: "#a855f7",
  originals: "#ff7a59",
} as const;
