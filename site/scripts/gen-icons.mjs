// Builds favicon.ico and apple-icon.png from src/app/icon.svg:  node scripts/gen-icons.mjs
import sharp from "sharp";
import { writeFileSync, readFileSync } from "node:fs";
const svg = readFileSync("src/app/icon.svg");
await sharp(svg, { density: 600 }).resize(180, 180).flatten({ background: "#141414" }).png().toFile("src/app/apple-icon.png");
const png = await sharp(svg, { density: 300 }).resize(32, 32).png().toBuffer();
const h = Buffer.alloc(22); h.writeUInt16LE(0,0); h.writeUInt16LE(1,2); h.writeUInt16LE(1,4);
h.writeUInt8(32,6); h.writeUInt8(32,7); h.writeUInt8(0,8); h.writeUInt8(0,9); h.writeUInt16LE(1,10); h.writeUInt16LE(32,12);
h.writeUInt32LE(png.length,14); h.writeUInt32LE(22,18);
writeFileSync("src/app/favicon.ico", Buffer.concat([h, png]));
console.log("icons ok");
