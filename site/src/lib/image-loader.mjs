// next/image loader for the static build: maps each requested width to the
// nearest pre-generated WebP (see scripts/gen-optimized-images.mjs).
import { WIDTHS } from "./image-widths.mjs";

export default function imageLoader({ src, width }) {
  if (!src.startsWith("/images/")) return src;
  const w = WIDTHS.find((x) => x >= width) ?? WIDTHS[WIDTHS.length - 1];
  return `/_img${src.replace(/\.(png|jpe?g|webp)$/i, "")}-${w}.webp`;
}
