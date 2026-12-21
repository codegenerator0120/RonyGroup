// Draws a level at native pixel size into a small buffer, then scales it up by a whole number.
import { T, gateOpen, type Event, type Level, type State, type Who } from "../game/engine.ts";
import { C, MOON_GLYPH, SUN_GLYPH, SYMBOLS, drawBits, sprites } from "./sprites.ts";

export const TS = 16;
const STEP_MS = 120;
const hash = (n: number) => (((n + 1) * 2654435761) >>> 0) / 4294967296;
const ease = (t: number) => 1 - (1 - t) * (1 - t);
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

function tileOf(l: Level, x: number, y: number) {
  return x < 0 || y < 0 || x >= l.w || y >= l.h ? T.VOID : l.tiles[y * l.w + x];
}

// ---------- static layer ----------

function floor(ctx: CanvasRenderingContext2D, x: number, y: number, i: number) {
  const px = x * TS;
  const py = y * TS;
  ctx.fillStyle = hash(i) < 0.5 ? C.floor : C.floorAlt;
  ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = C.grout;
  ctx.fillRect(px, py, TS, 1);
  ctx.fillRect(px, py, 1, TS);
  ctx.fillStyle = C.speck;
  const n = Math.floor(hash(i * 7) * 3);
  for (let k = 0; k < n; k++) ctx.fillRect(px + 2 + Math.floor(hash(i * 13 + k) * 12), py + 2 + Math.floor(hash(i * 17 + k) * 12), 1, 1);
}

function colourFloor(ctx: CanvasRenderingContext2D, x: number, y: number, sun: boolean) {
  const px = x * TS;
  const py = y * TS;
  ctx.fillStyle = sun ? C.amberDeep : C.tealDeep;
  ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = sun ? C.amberMid : C.tealMid;
  ctx.fillRect(px + 1, py + 1, 14, 14);
  ctx.fillStyle = sun ? C.amber : C.teal;
  ctx.globalAlpha = 0.5;
  if (sun) {
    // little sparkles: Sol's floor
    for (const [dx, dy] of [[4, 4], [11, 11]]) {
      ctx.fillRect(px + dx - 1, py + dy, 3, 1);
      ctx.fillRect(px + dx, py + dy - 1, 1, 3);
    }
    ctx.fillRect(px + 11, py + 4, 1, 1);
    ctx.fillRect(px + 4, py + 11, 1, 1);
  } else {
    // waves: Nox's floor
    for (const wy of [5, 11]) for (let k = 0; k < 12; k++) ctx.fillRect(px + 2 + k, py + wy + (((k + 1) >> 1) % 2), 1, 1);
  }
  ctx.globalAlpha = 0.35;
  ctx.fillRect(px + 1, py + 1, 14, 1);
  ctx.globalAlpha = 1;
}

function wall(ctx: CanvasRenderingContext2D, l: Level, x: number, y: number) {
  const px = x * TS;
  const py = y * TS;
  const below = tileOf(l, x, y + 1);
  const front = below !== T.WALL && below !== T.VOID;
  const topH = front ? 10 : TS;
  const open = (t: number) => t !== T.WALL && t !== T.VOID;
  // top surface with a brick pattern
  ctx.fillStyle = "#342d68";
  ctx.fillRect(px, py, TS, topH);
  ctx.fillStyle = "#2a2458";
  for (let r = 0; r * 5 < topH; r++) {
    const ry = py + r * 5 + 4;
    if (ry < py + topH) ctx.fillRect(px, ry, TS, 1);
    const jx = px + ((r + y) % 2 ? 4 : 11);
    ctx.fillRect(jx, py + r * 5, 1, Math.min(4, py + topH - (py + r * 5)));
  }
  ctx.fillStyle = "#3d3577";
  const i = y * l.w + x;
  for (let k = 0; k < 2; k++) ctx.fillRect(px + 1 + Math.floor(hash(i * 5 + k) * 13), py + 1 + Math.floor(hash(i * 11 + k) * (topH - 2)), 2, 1);
  // edges: lit where they meet the room, dark where they meet the night
  const up = tileOf(l, x, y - 1);
  const left = tileOf(l, x - 1, y);
  const right = tileOf(l, x + 1, y);
  ctx.fillStyle = "#6a5fc0";
  if (open(up)) ctx.fillRect(px, py, TS, 1);
  if (open(left)) ctx.fillRect(px, py, 1, topH);
  if (open(right)) ctx.fillRect(px + 15, py, 1, topH);
  ctx.fillStyle = "#0b0918";
  if (up === T.VOID) ctx.fillRect(px, py, TS, 1);
  if (left === T.VOID) ctx.fillRect(px, py, 1, TS);
  if (right === T.VOID) ctx.fillRect(px + 15, py, 1, TS);
  if (below === T.VOID) ctx.fillRect(px, py + 15, TS, 1);
  if (front) {
    ctx.fillStyle = "#211b45";
    ctx.fillRect(px, py + 10, TS, 6);
    ctx.fillStyle = "#4a4190";
    ctx.fillRect(px, py + 10, TS, 1);
    ctx.fillStyle = "#18132f";
    ctx.fillRect(px, py + 13, TS, 1);
    ctx.fillRect(px + (x % 2 ? 5 : 12), py + 11, 1, 2);
    ctx.fillRect(px + (x % 2 ? 1 : 8), py + 14, 1, 2);
  }
}

function pit(ctx: CanvasRenderingContext2D, x: number, y: number, i: number) {
  const px = x * TS;
  const py = y * TS;
  ctx.fillStyle = C.pit;
  ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = "#2a2350";
  ctx.fillRect(px, py, TS, 1);
  ctx.fillStyle = "#181231";
  ctx.fillRect(px, py + 1, TS, 2);
  ctx.fillRect(px, py, 1, TS);
  ctx.fillRect(px + 15, py, 1, TS);
  ctx.fillStyle = "#231c47";
  for (let k = 0; k < 3; k++) ctx.fillRect(px + 3 + Math.floor(hash(i * 3 + k) * 10), py + 5 + Math.floor(hash(i * 19 + k) * 9), 1, 1);
}

function door(ctx: CanvasRenderingContext2D, x: number, y: number, sun: boolean) {
  const px = x * TS;
  const py = y * TS;
  // frame
  ctx.fillStyle = C.wallFace;
  ctx.fillRect(px + 2, py + 3, 12, 13);
  ctx.fillRect(px + 4, py + 1, 8, 2);
  ctx.fillStyle = C.wallLight;
  ctx.fillRect(px + 3, py + 3, 1, 13);
  ctx.fillRect(px + 4, py + 2, 1, 1);
  ctx.fillRect(px + 5, py + 1, 6, 1);
  // opening
  ctx.fillStyle = "#0b0918";
  ctx.fillRect(px + 4, py + 4, 8, 12);
  ctx.fillRect(px + 5, py + 3, 6, 1);
  drawBits(ctx, sun ? SUN_GLYPH : MOON_GLYPH, px + 5 - (sun ? 0 : -1), py + 6, sun ? C.amber : C.teal);
}

function stoneBase(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const cx = x * TS + 8;
  const cy = y * TS + 8;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const d = dx * dx + dy * dy;
      if (d > 38) continue;
      ctx.fillStyle = d > 26 ? "#1d1838" : d > 16 ? C.stoneDeep : "#3a2d6e";
      ctx.fillRect(cx + dx - 0.5 + 0.5, cy + dy, 1, 1);
    }
  }
}

export function drawStatic(l: Level): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = l.w * TS;
  cv.height = l.h * TS;
  const ctx = cv.getContext("2d")!;
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      const i = y * l.w + x;
      const t = l.tiles[i];
      if (t === T.VOID || t === T.WALL) continue;
      if (t === T.SUN) colourFloor(ctx, x, y, true);
      else if (t === T.MOON) colourFloor(ctx, x, y, false);
      else if (t === T.PIT) pit(ctx, x, y, i);
      else floor(ctx, x, y, i);
      if (t === T.EXIT_SUN) door(ctx, x, y, true);
      if (t === T.EXIT_MOON) door(ctx, x, y, false);
      if (t === T.STONE) stoneBase(ctx, x, y);
      // shade under the wall above
      if (tileOf(l, x, y - 1) === T.WALL) {
        ctx.fillStyle = C.shadow;
        ctx.fillRect(x * TS, y * TS, TS, 3);
      }
    }
  }
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (l.tiles[y * l.w + x] === T.WALL) wall(ctx, l, x, y);
  return cv;
}

// ---------- dynamic pieces ----------

function crate(ctx: CanvasRenderingContext2D, px: number, py: number) {
  ctx.fillStyle = "rgba(6,4,16,0.5)";
  ctx.fillRect(px + 2, py + 14, 13, 2);
  ctx.fillStyle = C.woodLine;
  ctx.fillRect(px + 1, py + 1, 14, 14);
  ctx.fillStyle = C.wood;
  ctx.fillRect(px + 2, py + 2, 12, 12);
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(px + 2, py + 2, 12, 1);
  ctx.fillRect(px + 2, py + 2, 1, 12);
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(px + 2, py + 13, 12, 1);
  ctx.fillRect(px + 13, py + 2, 1, 12);
  ctx.fillRect(px + 3, py + 7, 10, 1);
  // diagonal brace
  for (let k = 0; k < 9; k++) ctx.fillRect(px + 3 + k, py + 11 - Math.floor(k / 2), 1, 1);
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(px + 4, py + 4, 1, 1);
  ctx.fillRect(px + 11, py + 4, 1, 1);
  ctx.fillRect(px + 4, py + 10, 1, 1);
  ctx.fillRect(px + 11, py + 10, 1, 1);
}

function filledPit(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const px = x * TS;
  const py = y * TS;
  ctx.fillStyle = C.woodLine;
  ctx.fillRect(px, py, TS, TS);
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(px + 1, py + 2, 14, 13);
  ctx.fillStyle = "#83552c";
  ctx.fillRect(px + 1, py + 5, 14, 1);
  ctx.fillRect(px + 1, py + 9, 14, 1);
  ctx.fillRect(px + 1, py + 13, 14, 1);
  ctx.fillStyle = "#181231";
  ctx.fillRect(px, py, TS, 1);
}

function plate(ctx: CanvasRenderingContext2D, x: number, y: number, id: number, down: number) {
  const px = x * TS;
  const py = y * TS;
  const col = C.links[id];
  const sink = Math.round(down);
  ctx.fillStyle = "#15112c";
  ctx.fillRect(px + 2, py + 3, 12, 12);
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.45 + 0.55 * down;
  ctx.fillRect(px + 2, py + 2 + sink, 12, 12);
  ctx.globalAlpha = 1;
  ctx.fillStyle = down > 0.5 ? "#2c2552" : "#231d45";
  ctx.fillRect(px + 3, py + 3 + sink, 10, 10);
  drawBits(ctx, SYMBOLS[id], px + 6, py + 5 + sink, col);
  if (!sink) {
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(px + 2, py + 2, 12, 1);
  }
}

function gate(ctx: CanvasRenderingContext2D, x: number, y: number, id: number, open: number) {
  const px = x * TS;
  const py = y * TS;
  const col = C.links[id];
  // slot in the floor, always visible
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.35;
  for (let k = 0; k < 14; k += 3) {
    ctx.fillRect(px + 1 + k, py + 1, 2, 1);
    ctx.fillRect(px + 1 + k, py + 14, 2, 1);
  }
  ctx.globalAlpha = 1;
  const h = Math.round(14 * (1 - open));
  if (h <= 0) return;
  const top = py + 15 - h;
  ctx.fillStyle = "rgba(6,4,16,0.45)";
  ctx.fillRect(px + 1, py + 15, 14, 1);
  for (const bx of [2, 6, 10, 13]) {
    ctx.fillStyle = col;
    ctx.fillRect(px + bx, top, 2, h);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(px + bx, top, 1, h);
  }
  ctx.fillStyle = col;
  ctx.fillRect(px + 1, top, 14, 2);
  if (h > 8) {
    ctx.fillStyle = "#15112c";
    ctx.fillRect(px + 5, top + 2, 7, 7);
    drawBits(ctx, SYMBOLS[id], px + 6, top + 3, col);
  }
}

// ---------- the renderer ----------

type Tween = { fx: number; fy: number; tx: number; ty: number; t0: number; dur: number; hop: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; g: number };
export type Ping = { who: Who; at: number; t0: number };

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  buf = document.createElement("canvas");
  bctx = this.buf.getContext("2d")!;
  level: Level | null = null;
  state: State | null = null;
  staticLayer: HTMLCanvasElement | null = null;
  scale = 4;
  ox = 0;
  oy = 0;
  insetTop = 0;
  insetBottom = 0;
  reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** A small arrow over the character you control (online, or the active one on touch). */
  marker: Who | null = null;

  private players: Tween[] = [];
  private face: [number, number] = [0, 1];
  private flash: [number, number] = [-1e9, -1e9];
  private bumpAt: [{ t0: number; dx: number; dy: number }, { t0: number; dx: number; dy: number }] = [
    { t0: -1e9, dx: 0, dy: 0 },
    { t0: -1e9, dx: 0, dy: 0 },
  ];
  private crateTweens = new Map<number, Tween>();
  private ghosts: Tween[] = [];
  private fillDone = new Map<number, number>();
  private plateA: number[] = [];
  private gateA: number[] = [];
  private particles: Particle[] = [];
  private pings: Ping[] = [];
  private stars: { x: number; y: number; p: number; s: number; big: boolean }[] = [];
  private shakeUntil = 0;
  private introAt = 0;
  private wonAt = 0;
  private blinkAt: [number, number] = [0, 0];
  private last = 0;
  private vignette: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
  }

  setInsets(top: number, bottom: number) {
    this.insetTop = top;
    this.insetBottom = bottom;
    this.resize();
  }

  setLevel(level: Level, state: State, now = performance.now()) {
    this.level = level;
    this.staticLayer = drawStatic(level);
    this.introAt = now;
    this.wonAt = state.won ? now : 0;
    this.particles = [];
    this.pings = [];
    this.face = [0, 1];
    this.snap(state);
    this.resize();
  }

  /** Jump straight to a state: undo, restart, joining a room. */
  snap(state: State) {
    const l = this.level!;
    this.state = state;
    this.players = [0, 1].map((w) => {
      const [x, y] = this.px(state.p[w]);
      return { fx: x, fy: y, tx: x, ty: y, t0: 0, dur: 1, hop: 0 };
    });
    this.crateTweens.clear();
    this.ghosts = [];
    this.fillDone.clear();
    this.plateA = l.tiles.map((t, i) => (t === T.PLATE && this.occupied(state, i) ? 1 : 0));
    this.gateA = l.tiles.map((t, i) => (t === T.GATE && gateOpen(l, state, i) ? 1 : 0));
    if (!state.won) this.wonAt = 0;
  }

  /** Animate from the current state to the next one. */
  apply(state: State, events: Event[], now = performance.now()) {
    this.state = state;
    const filled = new Set(events.filter((e) => e.k === "fill").map((e) => (e as { at: number }).at));
    for (const e of events) {
      if (e.k === "step") {
        const cur = this.playerPos(e.who, now);
        const [tx, ty] = this.px(e.to);
        this.players[e.who] = { fx: cur[0], fy: cur[1], tx, ty, t0: now, dur: STEP_MS, hop: 2 };
        const dx = (e.to % this.level!.w) - (e.from % this.level!.w);
        if (dx) this.face[e.who] = dx > 0 ? 0 : 1;
      } else if (e.k === "push") {
        const [fx, fy] = this.px(e.from);
        const [tx, ty] = this.px(e.to);
        const tw = { fx, fy, tx, ty, t0: now, dur: STEP_MS, hop: 0 };
        if (filled.has(e.to)) {
          this.ghosts.push(tw);
          this.fillDone.set(e.to, now + STEP_MS);
        } else this.crateTweens.set(e.to, tw);
      } else if (e.k === "fill") {
        const [x, y] = this.px(e.at);
        setTimeout(() => {
          this.dust(x + 8, y + 8, 14, "#8a6a4a");
          this.shake(140);
        }, STEP_MS);
      } else if (e.k === "swap") {
        for (const w of [0, 1] as Who[]) {
          const [x, y] = this.px(state.p[w]);
          this.players[w] = { fx: x, fy: y, tx: x, ty: y, t0: 0, dur: 1, hop: 0 };
          this.flash[w] = now;
          this.burst(x + 8, y + 8, 18, [C.stone, C.white, w ? C.teal : C.amber], 1.4);
        }
        this.beam(state.p[0], state.p[1]);
      } else if (e.k === "plate" && e.down) {
        const [x, y] = this.px(e.at);
        this.dust(x + 8, y + 12, 5, C.links[this.level!.link[e.at]]);
      } else if (e.k === "win") {
        this.wonAt = now;
        for (const w of [0, 1] as Who[]) {
          const [x, y] = this.px(state.p[w]);
          setTimeout(() => this.confetti(x + 8, y + 4), STEP_MS);
        }
      }
    }
  }

  bump(who: Who, dx: number, dy: number, now = performance.now()) {
    this.bumpAt[who] = { t0: now, dx, dy };
    if (dx) this.face[who] = dx > 0 ? 0 : 1;
  }

  ping(who: Who, at: number, now = performance.now()) {
    this.pings = this.pings.filter((p) => p.who !== who);
    this.pings.push({ who, at, t0: now });
  }

  /** Which tile is under a point on screen, or -1. */
  tileAt(clientX: number, clientY: number): number {
    const l = this.level;
    if (!l) return -1;
    const r = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / r.width;
    const bx = ((clientX - r.left) * dpr) / this.scale - this.ox;
    const by = ((clientY - r.top) * dpr) / this.scale - this.oy;
    const x = Math.floor(bx / TS);
    const y = Math.floor(by / TS);
    if (x < 0 || y < 0 || x >= l.w || y >= l.h) return -1;
    return y * l.w + x;
  }

  /** Where a tile is on screen (CSS pixels, centre), for overlays. */
  tileCenter(i: number): [number, number] {
    const l = this.level!;
    const r = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / r.width;
    const x = ((this.ox + (i % l.w) * TS + 8) * this.scale) / dpr + r.left;
    const y = ((this.oy + Math.floor(i / l.w) * TS + 8) * this.scale) / dpr + r.top;
    return [x, y];
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const rect = this.canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width * dpr));
    const ch = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    const l = this.level;
    const top = this.insetTop * dpr;
    const bottom = this.insetBottom * dpr;
    const bw = l ? l.w * TS : 240;
    const bh = l ? l.h * TS : 160;
    const side = (rect.width < 600 ? 6 : 24) * dpr;
    const fit = Math.min((cw - side) / bw, (ch - top - bottom - 16 * dpr) / bh);
    this.scale = Math.max(1, Math.floor(fit));
    const W = Math.ceil(cw / this.scale);
    const H = Math.ceil(ch / this.scale);
    if (this.buf.width !== W || this.buf.height !== H) {
      this.buf.width = W;
      this.buf.height = H;
      this.makeStars(W, H);
      this.vignette = null;
    }
    this.ox = Math.floor((W - bw) / 2);
    const availTop = top / this.scale;
    const availH = H - availTop - bottom / this.scale;
    this.oy = Math.floor(availTop + (availH - bh) / 2);
  }

  frame(now: number) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    const b = this.bctx;
    const W = this.buf.width;
    const H = this.buf.height;
    b.imageSmoothingEnabled = false;

    // sky
    const g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.sky1);
    g.addColorStop(1, C.sky2);
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 900 * s.s + s.p));
      b.globalAlpha = this.reduced ? 0.6 : tw;
      b.fillStyle = s.big ? "#e9e3ff" : "#a99fe0";
      b.fillRect(s.x, s.y, 1, 1);
      if (s.big && tw > 0.8) {
        b.globalAlpha = (tw - 0.8) * 3;
        b.fillRect(s.x - 1, s.y, 3, 1);
        b.fillRect(s.x, s.y - 1, 1, 3);
      }
    }
    b.globalAlpha = 1;

    const l = this.level;
    const st = this.state;
    if (l && st && this.staticLayer) {
      const intro = this.reduced ? 1 : ease(clamp01((now - this.introAt) / 450));
      let sx = 0;
      let sy = 0;
      if (now < this.shakeUntil && !this.reduced) {
        sx = Math.round(Math.random() * 2 - 1);
        sy = Math.round(Math.random() * 2 - 1);
      }
      const ox = this.ox + sx;
      const oy = this.oy + sy + Math.round((1 - intro) * 10);
      b.save();
      b.globalAlpha = intro;
      b.translate(ox, oy);
      // soft drop shadow under the board
      b.fillStyle = "rgba(5,3,14,0.55)";
      b.fillRect(2, 4, l.w * TS, l.h * TS);
      b.drawImage(this.staticLayer, 0, 0);
      this.drawDynamic(b, l, st, now, dt);
      b.restore();
      b.globalAlpha = 1;
    }

    // particles (board space)
    b.save();
    b.translate(this.ox, this.oy);
    this.particles = this.particles.filter((p) => (p.life += dt) < p.max);
    for (const p of this.particles) {
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      b.globalAlpha = 1 - p.life / p.max;
      b.fillStyle = p.color;
      b.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    b.restore();
    b.globalAlpha = 1;

    // vignette
    if (!this.vignette) this.vignette = this.makeVignette(W, H);
    b.drawImage(this.vignette, 0, 0);

    const c = this.ctx;
    c.imageSmoothingEnabled = false;
    c.drawImage(this.buf, 0, 0, W * this.scale, H * this.scale);
  }

  // ---------- internals ----------

  private px(i: number): [number, number] {
    const w = this.level!.w;
    return [(i % w) * TS, Math.floor(i / w) * TS];
  }

  private occupied(s: State, i: number) {
    return s.p[0] === i || s.p[1] === i || s.crates.includes(i);
  }

  private playerPos(w: Who, now: number): [number, number] {
    const t = this.players[w];
    const k = clamp01((now - t.t0) / t.dur);
    const e = ease(k);
    return [t.fx + (t.tx - t.fx) * e, t.fy + (t.ty - t.fy) * e];
  }

  private drawDynamic(b: CanvasRenderingContext2D, l: Level, st: State, now: number, dt: number) {
    const k = Math.min(1, dt * 16);
    // pits filled by crates
    for (const i of st.filled) {
      const done = this.fillDone.get(i);
      if (done !== undefined && now < done) continue;
      const [x, y] = this.px(i);
      filledPit(b, x / TS, y / TS);
    }
    // plates, gates, stones, door glow
    for (let i = 0; i < l.tiles.length; i++) {
      const t = l.tiles[i];
      const x = i % l.w;
      const y = Math.floor(i / l.w);
      if (t === T.PLATE) {
        const target = this.occupied(st, i) ? 1 : 0;
        this.plateA[i] += (target - this.plateA[i]) * k;
        plate(b, x, y, l.link[i], this.plateA[i]);
      } else if (t === T.GATE) {
        const target = gateOpen(l, st, i) ? 1 : 0;
        this.gateA[i] += (target - this.gateA[i]) * k;
        if (Math.abs(target - this.gateA[i]) < 0.02) this.gateA[i] = target;
        gate(b, x, y, l.link[i], this.gateA[i]);
      } else if (t === T.STONE) {
        const both = l.tiles[st.p[0]] === T.STONE && l.tiles[st.p[1]] === T.STONE;
        const pulse = 0.5 + 0.5 * Math.sin(now / 420 + i);
        b.fillStyle = C.stone;
        b.globalAlpha = 0.45 + 0.4 * pulse + (both ? 0.3 : 0);
        const cx = x * TS + 8;
        const cy = y * TS + 8;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2 + now / 2400;
          b.fillRect(Math.round(cx + Math.cos(ang) * 5), Math.round(cy + Math.sin(ang) * 5), 1, 1);
        }
        b.globalAlpha = 0.9;
        b.fillRect(cx - 1, cy - 1, 2, 2);
        b.globalAlpha = 1;
      } else if (t === T.EXIT_SUN || t === T.EXIT_MOON) {
        const owner = t === T.EXIT_SUN ? 0 : 1;
        const home = st.p[owner] === i;
        const pulse = 0.5 + 0.5 * Math.sin(now / 600 + i);
        b.fillStyle = owner ? C.teal : C.amber;
        b.globalAlpha = home ? 0.55 : 0.12 + 0.12 * pulse;
        b.fillRect(x * TS + 4, y * TS + 4, 8, 12);
        b.globalAlpha = 1;
        if (!this.reduced && Math.random() < (home ? 0.25 : 0.04)) {
          this.particles.push({ x: x * TS + 5 + Math.random() * 6, y: y * TS + 14, vx: 0, vy: -10 - Math.random() * 10, life: 0, max: 0.9, color: owner ? C.teal : C.amber, size: 1, g: 0 });
        }
      }
    }
    // pings: an arrow bouncing over the tile and a ring
    this.pings = this.pings.filter((p) => now - p.t0 < 2600);
    for (const p of this.pings) {
      const [x, y] = this.px(p.at);
      const t = (now - p.t0) / 1000;
      const col = p.who ? C.teal : C.amber;
      const ring = (t * 1.6) % 1;
      b.strokeStyle = col;
      b.globalAlpha = 1 - ring;
      b.lineWidth = 1;
      const r = Math.round(2 + ring * 7);
      b.strokeRect(x + 8 - r + 0.5, y + 8 - r + 0.5, r * 2 - 1, r * 2 - 1);
      b.globalAlpha = 1;
    }
    // crates
    for (const i of st.crates) {
      const tw = this.crateTweens.get(i);
      let [x, y] = this.px(i);
      if (tw && now < tw.t0 + tw.dur) {
        const e = ease(clamp01((now - tw.t0) / tw.dur));
        x = tw.fx + (tw.tx - tw.fx) * e;
        y = tw.fy + (tw.ty - tw.fy) * e;
      }
      crate(b, Math.round(x), Math.round(y));
    }
    this.ghosts = this.ghosts.filter((g) => now < g.t0 + g.dur + 160);
    for (const g of this.ghosts) {
      const t = clamp01((now - g.t0) / g.dur);
      const x = g.fx + (g.tx - g.fx) * ease(t);
      const y = g.fy + (g.ty - g.fy) * ease(t);
      const sink = now > g.t0 + g.dur ? Math.round(((now - g.t0 - g.dur) / 160) * 4) : 0;
      b.save();
      b.beginPath();
      b.rect(g.tx - 16, g.ty - 16, 48, 32);
      b.clip();
      crate(b, Math.round(x), Math.round(y) + sink);
      b.restore();
    }
    // characters
    const sp = sprites();
    const order: Who[] = st.p[0] > st.p[1] ? [1, 0] : [0, 1];
    for (const w of order) {
      let [x, y] = this.playerPos(w, now);
      const tw = this.players[w];
      const kk = clamp01((now - tw.t0) / tw.dur);
      let lift = tw.hop ? Math.round(Math.sin(kk * Math.PI) * tw.hop) : 0;
      const bm = this.bumpAt[w];
      const bt = (now - bm.t0) / 140;
      if (bt < 1) {
        const off = Math.sin(bt * Math.PI) * 2;
        x += bm.dx * off;
        y += bm.dy * off;
      }
      if (st.won && this.wonAt && !this.reduced) lift += Math.round(Math.abs(Math.sin((now - this.wonAt) / 180 + w)) * 3);
      const idle = kk >= 1 && !this.reduced ? (Math.floor(now / 520 + w) % 2) : 0;
      if (now > this.blinkAt[w] + 160 && Math.random() < dt * 0.35) this.blinkAt[w] = now;
      const blinking = now - this.blinkAt[w] < 140;
      const set = w ? sp.nox : sp.sol;
      const img = (blinking ? set.blink : set.open)[this.face[w]];
      const rx = Math.round(x) + 1;
      const ry = Math.round(y) + 1 - lift + idle;
      // shadow
      b.fillStyle = "rgba(6,4,16,0.55)";
      b.fillRect(Math.round(x) + 4, Math.round(y) + 13, 9, 2);
      b.fillRect(Math.round(x) + 5, Math.round(y) + 15, 7, 1);
      b.drawImage(img, rx, ry);
      // feet
      b.fillStyle = w ? "#0b2a2f" : "#3a1a0c";
      const step = kk < 1 ? Math.floor(kk * 4) % 2 : 0;
      b.fillRect(rx + 4, ry + 13 - (step ? 1 : 0), 2, 1);
      b.fillRect(rx + 8, ry + 13 - (step ? 0 : 1) * (kk < 1 ? 1 : 0), 2, 1);
      // swap flash
      const f = (now - this.flash[w]) / 260;
      if (f < 1) {
        b.globalAlpha = 1 - f;
        b.drawImage(set.white[this.face[w]], rx, ry);
        b.globalAlpha = 1;
      }
    }
    // "you" marker
    if (this.marker !== null && !st.won) {
      const [x, y] = this.playerPos(this.marker, now);
      const bob = this.reduced ? 0 : Math.round((Math.sin(now / 300) + 1) * 0.8);
      b.fillStyle = this.marker ? C.teal : C.amber;
      b.globalAlpha = 0.9;
      const ax = Math.round(x) + 6;
      const ay = Math.round(y) - 5 - bob;
      b.fillRect(ax, ay, 5, 1);
      b.fillRect(ax + 1, ay + 1, 3, 1);
      b.fillRect(ax + 2, ay + 2, 1, 1);
      b.globalAlpha = 1;
    }
    // pings arrows on top
    for (const p of this.pings) {
      const [x, y] = this.px(p.at);
      const t = (now - p.t0) / 1000;
      const bounce = Math.round(Math.abs(Math.sin(t * 6)) * 3);
      b.fillStyle = p.who ? C.teal : C.amber;
      const ax = x + 5;
      const ay = y - 9 - bounce;
      b.fillRect(ax, ay, 7, 2);
      b.fillRect(ax + 1, ay + 2, 5, 1);
      b.fillRect(ax + 2, ay + 3, 3, 1);
      b.fillRect(ax + 3, ay + 4, 1, 1);
    }
    // light: additive glow around the characters, doors and stones
    b.globalCompositeOperation = "lighter";
    for (const w of [0, 1] as Who[]) {
      const [x, y] = this.playerPos(w, now);
      this.glow(b, x + 8, y + 8, 30, w ? "62,224,197" : "255,181,71", 0.16);
    }
    for (let i = 0; i < l.tiles.length; i++) {
      const t = l.tiles[i];
      if (t === T.STONE) this.glow(b, (i % l.w) * TS + 8, Math.floor(i / l.w) * TS + 8, 18, "180,140,255", 0.12);
      if (t === T.EXIT_SUN || t === T.EXIT_MOON) this.glow(b, (i % l.w) * TS + 8, Math.floor(i / l.w) * TS + 9, 20, t === T.EXIT_SUN ? "255,181,71" : "62,224,197", 0.1);
    }
    b.globalCompositeOperation = "source-over";
  }

  private glow(b: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) {
    const g = b.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    b.fillStyle = g;
    b.fillRect(x - r, y - r, r * 2, r * 2);
  }

  private makeStars(W: number, H: number) {
    const n = Math.floor((W * H) / 380);
    this.stars = Array.from({ length: n }, (_, i) => ({
      x: Math.floor(hash(i * 3) * W),
      y: Math.floor(hash(i * 5 + 1) * H),
      p: hash(i * 7) * 6.28,
      s: 0.4 + hash(i * 11) * 1.6,
      big: hash(i * 13) < 0.12,
    }));
  }

  private makeVignette(W: number, H: number) {
    const v = document.createElement("canvas");
    v.width = W;
    v.height = H;
    const c = v.getContext("2d")!;
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(8,6,20,0)");
    g.addColorStop(1, "rgba(8,6,20,0.65)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    return v;
  }

  private shake(ms: number) {
    this.shakeUntil = performance.now() + ms;
  }

  private dust(x: number, y: number, n: number, color: string) {
    if (this.reduced) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 10 + Math.random() * 25;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, life: 0, max: 0.4 + Math.random() * 0.3, color, size: 1, g: 40 });
    }
  }

  private burst(x: number, y: number, n: number, colors: string[], speed = 1) {
    if (this.reduced) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = (20 + Math.random() * 30) * speed;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.5 + Math.random() * 0.3, color: colors[i % colors.length], size: Math.random() < 0.3 ? 2 : 1, g: 0 });
    }
  }

  private beam(a: number, b: number) {
    const [ax, ay] = this.px(a);
    const [bx, by] = this.px(b);
    const n = this.reduced ? 8 : 28;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.particles.push({ x: ax + 8 + (bx - ax) * t, y: ay + 8 + (by - ay) * t, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, life: 0, max: 0.35 + t * 0.2, color: i % 2 ? C.stone : C.white, size: 1, g: 0 });
    }
  }

  private confetti(x: number, y: number) {
    const colors = [C.amber, C.teal, C.stone, "#ff6b8b", "#a3e635", C.white];
    const n = this.reduced ? 12 : 46;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const s = 50 + Math.random() * 70;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 1.1 + Math.random() * 0.6, color: colors[i % colors.length], size: Math.random() < 0.5 ? 2 : 1, g: 140 });
    }
  }
}

/** A still picture of a level at 1x, for level cards. */
export function still(level: Level): HTMLCanvasElement {
  const cv = drawStatic(level);
  const b = cv.getContext("2d")!;
  const s = level.start;
  for (let i = 0; i < level.tiles.length; i++) {
    const t = level.tiles[i];
    const x = i % level.w;
    const y = Math.floor(i / level.w);
    if (t === T.PLATE) plate(b, x, y, level.link[i], 0);
    if (t === T.GATE) gate(b, x, y, level.link[i], 0);
  }
  for (const i of s.crates) crate(b, (i % level.w) * TS, Math.floor(i / level.w) * TS);
  const sp = sprites();
  for (const w of [0, 1] as Who[]) {
    const i = s.p[w];
    b.drawImage((w ? sp.nox : sp.sol).open[w], (i % level.w) * TS + 1, Math.floor(i / level.w) * TS + 1);
  }
  return cv;
}
