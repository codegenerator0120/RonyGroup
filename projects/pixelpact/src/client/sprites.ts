// Pixel art, drawn as text. Each character is one pixel; the palette maps characters to colours.
// Sprites are turned into small canvases once and drawn at whole-pixel positions, so they stay crisp.

export const C = {
  void: "#100d20",
  sky1: "#14112a",
  sky2: "#1d1840",
  floor: "#2a2550",
  floorAlt: "#2d2755",
  grout: "#221d43",
  speck: "#37306a",
  wallTop: "#4a4185",
  wallLight: "#5d53a3",
  wallFace: "#2c2553",
  wallDark: "#1b1636",
  shadow: "rgba(8,6,20,0.45)",
  amber: "#ffb547",
  amberDeep: "#7d4c1d",
  amberMid: "#a8672a",
  teal: "#3ee0c5",
  tealDeep: "#17564e",
  tealMid: "#1f7a6c",
  pit: "#06040e",
  pitRim: "#3a3270",
  wood: "#a0703f",
  woodDark: "#6b4423",
  woodLight: "#c99358",
  woodLine: "#3b2413",
  stone: "#b48cff",
  stoneDeep: "#4b3a8a",
  white: "#fff7e8",
  links: ["", "#ff6b8b", "#a3e635", "#60a5fa", "#f0abfc"],
} as const;

const SOL_PAL: Record<string, string> = {
  o: "#3a1a0c", b: "#ffb547", s: "#e2852a", h: "#ffe3a3", e: "#2a1208", c: "#ffd36b", w: "#fff7e8", f: "#3a1a0c",
};
const NOX_PAL: Record<string, string> = {
  o: "#0b2a2f", b: "#3ee0c5", s: "#1fa391", h: "#b8fff1", e: "#06201f", c: "#9ff5e6", w: "#f0fffb", f: "#0b2a2f",
};

// 14 x 14. c = sun rays / moon horns, h = highlight, s = shade, e = eyes.
const SOL = [
  "......cc......",
  "..c..c..c..c..",
  "...c......c...",
  "....oooooo....",
  "...obbbbbbo...",
  "..obhhbbbbbo..",
  "..obhbbbbbbo..",
  "..obwebbwebo..",
  "..obeebbeebo..",
  "..obbbbbbbso..",
  "..osbbbbbsso..",
  "...osssssso...",
  "....oooooo....",
  "..............",
];
const NOX = [
  "..cc......cc..",
  "...cc....cc...",
  "...oc....co...",
  "...oooooooo...",
  "..obbbbbbbbo..",
  "..obhhbbbbbo..",
  "..obhbbbbbbo..",
  "..obwebbwebo..",
  "..obeebbeebo..",
  "..obbbbbbbso..",
  "..osbbbbbsso..",
  "...osssssso...",
  "....oooooo....",
  "..............",
];

function paint(rows: string[], pal: Record<string, string>, map?: (ch: string, x: number, y: number) => string): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = rows[0].length;
  cv.height = rows.length;
  const ctx = cv.getContext("2d")!;
  rows.forEach((row, y) => {
    [...row].forEach((raw, x) => {
      const ch = map ? map(raw, x, y) : raw;
      if (ch === "." || !pal[ch]) return;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return cv;
}

function flip(src: HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = src.width;
  cv.height = src.height;
  const ctx = cv.getContext("2d")!;
  ctx.scale(-1, 1);
  ctx.drawImage(src, -src.width, 0);
  return cv;
}

export type CharSprites = { open: HTMLCanvasElement[]; blink: HTMLCanvasElement[]; white: HTMLCanvasElement[] }; // [right, left]

function character(rows: string[], pal: Record<string, string>): CharSprites {
  const open = paint(rows, pal);
  // Blink: eyes become a closed line on the lower eye row.
  const blink = paint(rows, pal, (ch, _x, y) => (ch === "e" || ch === "w" ? (y === 8 ? "e" : "b") : ch));
  const white = paint(rows, { x: "#fff7e8" }, (ch) => (ch === "." ? "." : "x"));
  return { open: [open, flip(open)], blink: [blink, flip(blink)], white: [white, flip(white)] };
}

let cache: { sol: CharSprites; nox: CharSprites } | null = null;
export function sprites() {
  if (!cache) cache = { sol: character(SOL, SOL_PAL), nox: character(NOX, NOX_PAL) };
  return cache;
}

export const CHAR_COLORS = [SOL_PAL, NOX_PAL];

/** Little link symbols (5x5): circle, triangle, square, diamond. */
export const SYMBOLS: string[][] = [
  [],
  [".###.", "#...#", "#...#", "#...#", ".###."],
  ["..#..", ".#.#.", ".#.#.", "#...#", "#####"],
  ["#####", "#...#", "#...#", "#...#", "#####"],
  ["..#..", ".#.#.", "#...#", ".#.#.", "..#.."],
];

export function drawBits(ctx: CanvasRenderingContext2D, bits: string[], x: number, y: number, color: string) {
  ctx.fillStyle = color;
  bits.forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && ctx.fillRect(x + i, y + j, 1, 1)));
}

/** Sun (Sol's door) and moon (Nox's door) emblems, 7x7. */
export const SUN_GLYPH = ["...#...", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "...#..."];
export const MOON_GLYPH = ["..###..", ".##....", "##.....", "##.....", "##.....", ".##....", "..###.."];
