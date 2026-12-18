// Generates tiny blur-up placeholders + intrinsic sizes for every image in public/images.
// Run after adding or replacing images:  npm run images
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import sharp from "sharp";

const PUBLIC = "public";
const ROOT = join(PUBLIC, "images");
const OUT = "src/data/image-placeholders.json";

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : /\.(png|jpe?g|webp|avif)$/i.test(name) ? [p] : [];
  });
}

const result = {};
for (const file of walk(ROOT).sort()) {
  const { width, height } = await sharp(file).metadata();
  const tiny = await sharp(file).resize(16, Math.max(1, Math.round((16 * height) / width))).webp({ quality: 40 }).toBuffer();
  const key = "/" + relative(PUBLIC, file).split(sep).join("/");
  result[key] = { width, height, blurDataURL: `data:image/webp;base64,${tiny.toString("base64")}` };
}

writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(`[images] ${Object.keys(result).length} placeholders → ${OUT}`);
