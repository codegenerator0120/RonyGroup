// Static-export image step (for Cloudflare and any static host).
// Next's on-the-fly image optimizer needs a server, so we make the
// resized WebP files ahead of time. src/lib/image-loader.mjs points
// <Image> at these files. Output: public/_img (git-ignored, rebuilt on every build).
import { readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join, relative, dirname, extname } from "node:path";
import sharp from "sharp";
import { WIDTHS } from "../src/lib/image-widths.mjs";

const SRC = "public/images";
const OUT = "public/_img";

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(SRC).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
let made = 0;
for (const file of files) {
  const rel = relative("public", file).replace(/\\/g, "/"); // images/projects/x.png
  const base = rel.slice(0, -extname(rel).length);
  const { width: srcW } = await sharp(file).metadata();
  for (const w of WIDTHS) {
    const out = join(OUT, `${base}-${w}.webp`);
    if (existsSync(out)) continue;
    mkdirSync(dirname(out), { recursive: true });
    await sharp(file)
      .resize({ width: Math.min(w, srcW), withoutEnlargement: true })
      .webp({ quality: 75 })
      .toFile(out);
    made++;
  }
}
console.log(`[images] ${files.length} images, ${made} new WebP files in ${OUT}`);
