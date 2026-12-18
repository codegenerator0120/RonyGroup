// Windows fix: Next.js retries locked-file renames with no delay, so a brief
// antivirus scan of the .next folder makes dev/build crash with EBUSY.
// This adds a short wait between retries. Runs automatically after `npm install`.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const file = "node_modules/next/dist/lib/fs/rename.js";
const marker = "/* rony-patch: retry delay */";
if (!existsSync(file)) process.exit(0);
const src = readFileSync(file, "utf8");
if (src.includes(marker)) process.exit(0);
const target = "        // Attempt again\n";
if (!src.includes(target)) {
  console.warn("[patch-next-rename] pattern not found; Next.js may have changed. Skipping.");
  process.exit(0);
}
const patched = src.replace(
  target,
  `        ${marker} Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(25 * (attempt + 1), 250));\n${target}`,
);
writeFileSync(file, patched);
console.log("[patch-next-rename] applied");
